import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";

const MainLayout = ({ className = "" }) => {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <main
        id="main-content"
        className={`
    lg:ml-64 min-h-screen p-4 lg:p-6
    ${className}
  `.trim()}
      >
        <Outlet />
      </main>
    </div>
  );
};

export default MainLayout;
