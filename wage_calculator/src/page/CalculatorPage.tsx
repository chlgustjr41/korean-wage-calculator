import React, { useState } from "react";
import { useQueryClient } from "react-query";
import { theme } from "../theme/theme";
import { Box, Divider, Fade, Tab, Tabs } from "@mui/material";
import { CalculatorAppBar } from "../component/general/CalculatorAppBar";
import TabPanel from "../component/general/TabPanel";

import { MainMenuPanel } from "../component/panel/MainMenuPanel";
import { WorkerInfoPanel } from "../component/panel/WorkerInfoPanel";
import { WorkerScheduleInput } from "../component/panel/WorkerScheduleInput";
import { Workspace } from "../component/workspace/Workspace";

type Design = "new" | "classic";
const DESIGN_KEY = "wageCalculator.design";

const readDesign = (): Design => {
  try {
    return window.localStorage.getItem(DESIGN_KEY) === "classic" ? "classic" : "new";
  } catch {
    return "new";
  }
};

/** The original screens: three tabs for settings, workers and the timesheet. */
const ClassicCalculator: React.FC<{ onSwitchToNew(): void }> = ({ onSwitchToNew }) => {
  const [tabIndex, setTabIndex] = useState(0);

  const tabPanelProps = (index: number) => {
    return {
      id: `vertical-tab-${index}`,
      "aria-controls": `vertical-tabpanel-${index}`,
    };
  };

  const handleTabPanelChange = (
    event: React.SyntheticEvent,
    newValue: number
  ) => {
    setTabIndex(newValue);
  };

  return (
    <>
      <Box
        bgcolor={theme.palette.background.default}
      >
        <Fade in={true}>
          <Box display="flex" flexDirection="column" height="100%">
            <CalculatorAppBar onSwitchDesign={onSwitchToNew} />
            <Box display="flex" height="100%">
              <Tabs
                orientation="vertical"
                variant="scrollable"
                value={tabIndex}
                onChange={handleTabPanelChange}
                sx={{
                  width: 125,
                  minWidth: 125,
                  bgcolor: "white",
                }}
              >
                <Tab
                  label="메뉴"
                  {...tabPanelProps(0)}
                  sx={{
                    textTransform: "none",
                  }}
                />
                <Tab
                  label="아르바이트생 정보"
                  {...tabPanelProps(1)}
                  sx={{ textTransform: "none" }}
                />
                <Tab
                  label="아르바이트생 근무표"
                  {...tabPanelProps(1)}
                  sx={{ textTransform: "none" }}
                />
              </Tabs>
              <Divider orientation="vertical" />

              <TabPanel value={tabIndex} index={0}>
                <MainMenuPanel />
              </TabPanel>
              <TabPanel value={tabIndex} index={1}>
                <WorkerInfoPanel />
              </TabPanel>
              <TabPanel value={tabIndex} index={2}>
                <WorkerScheduleInput />
              </TabPanel>
            </Box>
          </Box>
        </Fade>
      </Box>
    </>
  );
};

/**
 * The calculator, in the v1.1 design or the original one. Both read and save
 * the same data with the same formulas; the choice is remembered on this device.
 */
const CalculatorPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [design, setDesign] = useState<Design>(readDesign);

  const switchTo = (next: Design) => {
    try {
      window.localStorage.setItem(DESIGN_KEY, next);
    } catch {
      // The choice simply is not remembered when storage is unavailable.
    }
    // The two designs load data separately, so the one being opened must read it again.
    queryClient.invalidateQueries();
    setDesign(next);
  };

  return design === "classic" ? (
    <ClassicCalculator onSwitchToNew={() => switchTo("new")} />
  ) : (
    <Workspace onSwitchToClassic={() => switchTo("classic")} />
  );
};

export default CalculatorPage;
