import { useState, useEffect, useCallback, useMemo } from "react";
import { AuthContext } from "./AuthContext";
import {
  initializeAuth,
  register as serviceRegister,
  login as serviceLogin,
  logout as serviceLogout,
  restoreSession as serviceRestoreSession,
  applyVolunteer as serviceApplyVolunteer,
  updateUser as serviceUpdateUser,
  getAllUsers as serviceGetAllUsers,
  createManagedUser as serviceCreateManagedUser,
  updateManagedUser as serviceUpdateManagedUser,
  blockManagedUser as serviceBlockManagedUser,
  unblockManagedUser as serviceUnblockManagedUser,
  deleteManagedUser as serviceDeleteManagedUser,
} from "../services/authService";
import {
  hasPermission,
  isApprovedVolunteer,
  PERMISSIONS,
} from "../utils/permissions";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [users, setUsers] = useState([]);
  const [isUsersLoading, setIsUsersLoading] = useState(false);

  const isAuthenticated = user !== null;
  const isAdmin = user?.role === "admin";
  const isOperationsManager = user?.role === "operations_manager";
  const can = useCallback(
    (permission) => hasPermission(user, permission),
    [user],
  );
  const canVolunteer = isApprovedVolunteer(user);

  // Initialization: initialize auth + restore session
  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        setIsLoading(true);
        setError(null);

        await initializeAuth();
        if (!mounted) return;

        const restoredUser = await serviceRestoreSession();
        if (!mounted) return;

        setUser(restoredUser);

        if (restoredUser?.role === "admin") {
          setIsUsersLoading(true);

          void serviceGetAllUsers()
            .then((allUsers) => {
              if (mounted) setUsers(allUsers);
            })
            .catch((err) => {
              if (mounted) {
                setError(err.message ?? "Failed to load users");
              }
            })
            .finally(() => {
              if (mounted) setIsUsersLoading(false);
            });
        }
      } catch (err) {
        if (!mounted) return;

        setError(err.message ?? "Failed to initialize authentication");
        setUser(null);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    initAuth();

    return () => {
      mounted = false;
    };
  }, []);
  const refreshUsers = useCallback(async () => {
    setIsUsersLoading(true);

    try {
      const allUsers = await serviceGetAllUsers();
      setUsers(allUsers);
      return allUsers;
    } catch (err) {
      const message = err.message ?? "Failed to load users";
      setError(message);
      throw err;
    } finally {
      setIsUsersLoading(false);
    }
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    try {
      const currentUser = await serviceRestoreSession();
      setUser(currentUser);
      return currentUser;
    } catch (err) {
      const message = err.message ?? "Failed to refresh account";
      setError(message);
      throw err;
    }
  }, []);
  const syncVolunteerStatus = useCallback((userId, volunteerStatus) => {
    if (
      ![null, "pending", "approved", "rejected"].includes(volunteerStatus)
    ) {
      throw new Error("Invalid volunteer status synchronization");
    }

    setUser((currentUser) => {
      if (
        currentUser?.role !== "user" ||
        Number(currentUser.id) !== Number(userId) ||
        currentUser.volunteerStatus === volunteerStatus
      ) {
        return currentUser;
      }

      return { ...currentUser, volunteerStatus };
    });
  }, []);

  useEffect(() => {
    if (!user || typeof window === "undefined") return undefined;

    const handleUsersStorageChange = (event) => {
      if (event.key !== "echo-safety-users") return;

      void serviceRestoreSession()
        .then(setUser)
        .catch((refreshError) => {
          setError(refreshError.message ?? "Failed to refresh account");
        });

      if (hasPermission(user, PERMISSIONS.USERS_VIEW)) {
        void refreshUsers().catch((refreshError) => {
          setError(refreshError.message ?? "Failed to load users");
        });
      }
    };

    window.addEventListener("storage", handleUsersStorageChange);
    return () => window.removeEventListener("storage", handleUsersStorageChange);
  }, [refreshUsers, user]);

  const login = useCallback(async (email, password) => {
    setError(null);
    try {
      const loggedInUser = await serviceLogin(email, password);
      if (loggedInUser) {
        setUser(loggedInUser);
        return { success: true, user: loggedInUser };
      } else {
        setError("Invalid email or password");
        return { success: false, error: "Invalid email or password" };
      }
    } catch (err) {
      const message = err.message ?? "Login failed";
      setError(message);
      return { success: false, error: message };
    }
  }, []);

  const register = useCallback(
    async (userData) => {
      setError(null);
      try {
        const newUser = await serviceRegister(userData);
        if (user?.role === "admin") {
          await refreshUsers();
        }
        // Registration does NOT auto-login (adapter doesn't create session)
        return { success: true, user: newUser };
      } catch (err) {
        const message = err.message ?? "Registration failed";
        setError(message);
        return { success: false, error: message };
      }
    },
    [user, refreshUsers],
  );

  const logout = useCallback(async () => {
    setError(null);
    try {
      await serviceLogout();
      setUser(null);
      setUsers([]);
    } catch (err) {
      const message = err.message ?? "Logout failed";
      setError(message);
      throw err;
    }
  }, []);

  const applyVolunteer = useCallback(async (applicationData) => {
    setError(null);
    try {
      const result = await serviceApplyVolunteer(applicationData);
      if (result?.user) {
        setUser(result.user);

        return { success: true, application: result.application };
      } else {
        setError("Failed to apply for volunteering");
        return { success: false, error: "Failed to apply for volunteering" };
      }
    } catch (err) {
      const message = err.message ?? "Failed to apply for volunteering";
      setError(message);
      return { success: false, error: message };
    }
  }, []);

  const updateUser = useCallback(
    async (targetId, updates) => {
      setError(null);
      try {
        const updatedUser = await serviceUpdateUser(targetId, updates);
        if (updatedUser) {
          // Only update context user if it's the currently authenticated user

          if (user && user.id === updatedUser.id) {
            setUser(updatedUser);
          }
          if (user?.role === "admin") {
            await refreshUsers();
          }

          return { success: true, user: updatedUser };
        } else {
          setError("User not found or update failed");
          return { success: false, error: "User not found or update failed" };
        }
      } catch (err) {
        const message = err.message ?? "Failed to update user";
        setError(message);
        return { success: false, error: message };
      }
    },
    [user, refreshUsers],
  );
  const getAllUsers = refreshUsers;

  const createManagedUser = useCallback(async (data) => {
    const created = await serviceCreateManagedUser(data);
    await refreshUsers();
    return { success: true, user: created };
  }, [refreshUsers]);

  const updateManagedUser = useCallback(async (targetId, updates) => {
    const updated = await serviceUpdateManagedUser(targetId, updates);
    if (updated) await refreshUsers();
    if (user && user.id === updated?.id) setUser(updated);
    return { success: true, user: updated };
  }, [refreshUsers, user]);

  const blockManagedUser = useCallback(async (targetId, blockData) => {
    const blocked = await serviceBlockManagedUser(targetId, blockData);
    await refreshUsers();
    return { success: true, user: blocked };
  }, [refreshUsers]);

  const unblockManagedUser = useCallback(async (targetId) => {
    const unblocked = await serviceUnblockManagedUser(targetId);
    await refreshUsers();
    return { success: true, user: unblocked };
  }, [refreshUsers]);

  const deleteManagedUser = useCallback(async (targetId) => {
    await serviceDeleteManagedUser(targetId);
    await refreshUsers();
    return { success: true };
  }, [refreshUsers]);

  const value = useMemo(() => ({
    user,
    isLoading,
    error,
    isAuthenticated,
    isAdmin,
    isOperationsManager,
    can,
    canVolunteer,
    syncVolunteerStatus,
    login,
    register,
    logout,
    applyVolunteer,
    updateUser,
    getAllUsers,
    users,
    isUsersLoading,
    refreshUsers,
    refreshCurrentUser,
    createManagedUser,
    updateManagedUser,
    blockManagedUser,
    unblockManagedUser,
    deleteManagedUser,
    PERMISSIONS,
  }), [
    user,
    isLoading,
    error,
    isAuthenticated,
    isAdmin,
    isOperationsManager,
    can,
    canVolunteer,
    syncVolunteerStatus,
    login,
    register,
    logout,
    applyVolunteer,
    updateUser,
    getAllUsers,
    users,
    isUsersLoading,
    refreshUsers,
    refreshCurrentUser,
    createManagedUser,
    updateManagedUser,
    blockManagedUser,
    unblockManagedUser,
    deleteManagedUser,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
