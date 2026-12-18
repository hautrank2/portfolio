import type { ExperienceModel } from "~/types";

export const experienceData: ExperienceModel[] = [
  {
    company: "VNTT",
    role: "Frontend developer",
    duration: "Mar 2023 - present",
    href: "https://vntt.com.vn/",
    des: "As a Frontend developer, I am involved in UI/UX design and website development.",
    photos: [
      {
        title: "Nha Trang",
        description: "August 2024",
        imageUrl:
          "https://res.cloudinary.com/dhl9sisnc/image/upload/v1753499817/my-self/bcm/smic-nha_trang_sjduem.jpg",
      },
      {
        title: "Receive certificate of merit from the product manager",
        description: "January 2025",
        imageUrl:
          "https://res.cloudinary.com/dhl9sisnc/image/upload/v1753499791/my-self/bcm/orion_nnn_hvikt6.jpg",
      },
      {
        title: "Team building",
        description: "June 2025",
        imageUrl:
          "https://res.cloudinary.com/dhl9sisnc/image/upload/v1753500793/my-self/bcm/teambuilding2025_ysqkrn.jpg",
      },
      {
        title: "Team building in Mui Ne",
        description: "June 2026",
        imageUrl: "/vntt/mui-ne-2026-1.jpg",
        stack: ["/vntt/mui-ne-2026-2.jpg", "/vntt/mui-ne-2026-3.jpg", "/vntt/mui-ne-2026-4.jpg"],
      },
    ],
  },
  {
    company: "HCMC University of Technology and Education",
    role: "Software Engineering",
    duration: "Sep 2020 - Jul 2024",
    href: "https://hcmute.edu.vn",
    des: "I studied IT here with a major in Software Engineering. During my 4 years, I had some activities at the media group and received the Prize for Student of 5 merits.",
    photos: [
      {
        title: "Prize for Student of 5 merits",
        description: "January 2024",
        imageUrl:
          "https://res.cloudinary.com/dhl9sisnc/image/upload/v1753499927/my-self/university/prize-5.jpg",
      },
      {
        title: "Prize for Student of 5 merits",
        description: "January 2024",
        imageUrl:
          "https://res.cloudinary.com/dhl9sisnc/image/upload/v1753500033/my-self/university/prize-5-seft.jpg",
      },
    ],
  },
];
