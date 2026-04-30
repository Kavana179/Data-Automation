import { House, FileSearch, Target, Code, Play, BarChart3, Settings, Activity, ArrowRightLeft, Sparkles } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useLocation } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  useSidebar,
} from "@/components/ui/sidebar";

export function AppSidebar() {
  const { open } = useSidebar();
  const location = useLocation();

  // Menu items with specific hover colors
  const menuItems = [
    { title: "Home Dashboard", url: "/", icon: House, hoverClass: "hover:bg-blue-50 hover:border-blue-200", iconBg: "bg-blue-100 border-blue-200", iconColor: "text-blue-600" },
    { title: "AI Transform Assistant", url: "/transform-assistant", icon: Sparkles, hoverClass: "hover:bg-purple-50 hover:border-purple-200", iconBg: "bg-purple-100 border-purple-200", iconColor: "text-purple-600" },
    { title: "Automation Planning", url: "/planning", icon: Target, hoverClass: "hover:bg-blue-50 hover:border-blue-200", iconBg: "bg-white border-gray-200", iconColor: "text-blue-600" },
    { title: "Automation Development", url: "/projects", icon: Code, hoverClass: "hover:bg-purple-50 hover:border-purple-200", iconBg: "bg-white border-gray-200", iconColor: "text-purple-600" },
    { title: "Migration", url: "/migration", icon: ArrowRightLeft, hoverClass: "hover:bg-cyan-50 hover:border-cyan-200", iconBg: "bg-white border-gray-200", iconColor: "text-cyan-600" },
    { title: "Test Lab", url: "/test-lab-operations", icon: Play, hoverClass: "hover:bg-orange-50 hover:border-orange-200", iconBg: "bg-white border-gray-200", iconColor: "text-orange-600" },
    { title: "Reporting", url: "/result", icon: BarChart3, hoverClass: "hover:bg-cyan-50 hover:border-cyan-200", iconBg: "bg-white border-gray-200", iconColor: "text-cyan-600" },
  ];

  const maintenanceItem = { title: "Maintenance", icon: Settings, hoverClass: "hover:bg-rose-50 hover:border-rose-200", iconBg: "bg-white border-gray-200", iconColor: "text-rose-600", disabled: true };

  return (
    <Sidebar collapsible="icon">
      <SidebarContent className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto group-data-[collapsible=icon]:overflow-hidden px-3 py-4 space-y-2">
        <div className="mb-4">
          <NavLink
            to="/"
            end
            className={`group transition-all duration-200 cursor-pointer border rounded-lg p-4 w-full text-left hover:bg-blue-50 border-gray-200 hover:border-blue-200 flex items-center space-x-3 ${location.pathname === "/" ? "bg-blue-50 border-blue-200" : ""}`}
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-blue-100 border border-blue-200">
              <House className="w-4 h-4 text-blue-600" />
            </div>
            <div className="flex-1 text-left min-w-0">
              <div className="font-medium text-sm text-gray-900">Home Dashboard</div>
            </div>
          </NavLink>
        </div>

        <div className="space-y-1">
          {menuItems.slice(1).map((item) => (
            <NavLink
              key={item.title}
              to={item.url}
              end
              className={`group transition-all duration-200 cursor-pointer border rounded-lg p-4 w-full text-left ${item.hoverClass} border-gray-200 flex items-center space-x-3 ${location.pathname === item.url ? item.hoverClass.replace('hover:', '') : ""}`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${item.iconBg}`}>
                <item.icon className={`w-4 h-4 ${item.iconColor}`} />
              </div>
              <div className="flex-1 text-left min-w-0">
                <div className="font-medium text-sm text-gray-900">{item.title}</div>
              </div>
              <div className="flex items-center space-x-2 flex-shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-chevron-right w-4 h-4 text-gray-400">
                  <path d="m9 18 6-6-6-6"></path>
                </svg>
              </div>
            </NavLink>
          ))}
        </div>

        <div className="space-y-1">
          <button
            className={`group transition-all duration-200 border rounded-lg p-4 w-full text-left ${maintenanceItem.hoverClass} border-gray-200 opacity-75 cursor-not-allowed`}
            disabled
          >
            <div className="flex items-center space-x-3 w-full">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${maintenanceItem.iconBg}`}>
                <maintenanceItem.icon className={`w-4 h-4 ${maintenanceItem.iconColor}`} />
              </div>
              <div className="flex-1 text-left min-w-0">
                <div className="font-medium text-sm text-gray-900">{maintenanceItem.title}</div>
              </div>
              <div className="flex items-center space-x-2 flex-shrink-0"></div>
            </div>
          </button>
        </div>

        <div className="mt-4">
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-3 rounded-lg border border-green-200 hover:shadow-md transition-all duration-300">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-2.5 h-2.5 bg-green-400 rounded-full animate-pulse shadow-lg shadow-green-400/50"></div>
                <span className="text-sm font-semibold text-green-800">System Online</span>
              </div>
              <Activity className="w-4 h-4 text-green-600" />
            </div>
            <div className="text-xs text-green-600 mt-1 font-medium">All services operational</div>
          </div>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}
