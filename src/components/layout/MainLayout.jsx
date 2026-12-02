import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Sidebar from "./Sidebar";

const MainLayout = ({ className = "" }) => {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const isMapHome =
    location.pathname === "/dashboard" || location.pathname === "/map";
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div
      className={`app-shell app-shell--main ${
        isMapHome ? "app-shell--map-home" : ""
      } ${sidebarOpen && isMapHome ? "app-shell--sidebar-open" : ""}`}
    >
      <Sidebar isOpen={sidebarOpen} onOpenChange={setSidebarOpen} />
      <main
        id="main-content"
        className={`main-layout-content scroll-area scroll-area--contained min-w-0 ${
          isMapHome ? "main-layout-content--map-home" : ""
        } ${className}`.trim()}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, y: 12, scale: 0.995 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              shouldReduceMotion
                ? undefined
                : { opacity: 0, y: -8, scale: 0.995 }
            }
            transition={{ duration: shouldReduceMotion ? 0 : 0.28, ease: "easeOut" }}
          >
            <Outlet context={{ sidebarOpen, setSidebarOpen }} />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
};

export default MainLayout;
