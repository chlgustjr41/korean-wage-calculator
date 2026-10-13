import React, { useState } from "react";
import { AppHeaderV2 } from "../component/v2/AppHeaderV2";
import { MainMenuPanelV2 } from "../component/v2/MainMenuPanelV2";
import { WorkerInfoPanelV2 } from "../component/v2/WorkerInfoPanelV2";
import { WorkerScheduleInput } from "../component/panel/WorkerScheduleInput";
import { cn } from "../lib/utils";

const tabs = [
  { label: "메뉴", index: 0 },
  { label: "아르바이트생 정보", index: 1 },
  { label: "아르바이트생 근무표", index: 2 },
];

const CalculatorPageV2: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="flex flex-col min-h-screen bg-[#dad7cd]">
      <AppHeaderV2 />
      <div className="flex flex-1">
        {/* Sidebar */}
        <aside className="w-32 min-w-[8rem] bg-white shadow-sm flex flex-col">
          {tabs.map((tab) => (
            <button
              key={tab.index}
              onClick={() => setActiveTab(tab.index)}
              className={cn(
                "px-3 py-4 text-sm text-left leading-tight transition-colors border-b border-gray-100",
                activeTab === tab.index
                  ? "bg-green-50 text-green-800 font-semibold border-l-4 border-l-green-700"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900 border-l-4 border-l-transparent"
              )}
            >
              {tab.label}
            </button>
          ))}
        </aside>

        {/* Vertical separator */}
        <div className="w-px bg-gray-200" />

        {/* Content */}
        <main className="flex-1 overflow-auto">
          {activeTab === 0 && <MainMenuPanelV2 />}
          {activeTab === 1 && <WorkerInfoPanelV2 />}
          {activeTab === 2 && <WorkerScheduleInput />}
        </main>
      </div>
    </div>
  );
};

export default CalculatorPageV2;
