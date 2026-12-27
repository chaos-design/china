import type { PageResourceConfig } from "../../page-resources";

const officialsHubResource = {
  homeEntries: [
    {
      path: "/history/officials",
      dimensions: ["历史"],
      icon: "landmark",
      status: "available",
      title: "职官制度",
      description:
        "职官制度的两个读法：立体职官图谱与八朝品级对照，各有菜单入口，总目负责分发与读法说明。",
      screenshot: "officials.jpg",
      note: "总目分发职官图谱与品级对照两个视图（菜单里各有入口）；读沿革可转往制度沿革的官制专题。",
    },
  ],
} satisfies PageResourceConfig;

export default officialsHubResource;
