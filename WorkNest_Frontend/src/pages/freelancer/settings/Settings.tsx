import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useEffect, useRef, useState } from "react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import Profile from "./Profile";
import Experience from "./Experience";
import Education from "./Education";
import Portfolio from "./Portfolio";
import Security from "./Security";
import CVManager from "../CVManager";
import { CircleCheck } from "lucide-react";
import SettingsTour from "./SettingsTour";
import { Progress } from "@/components/ui/progress";
import userService from "@/api/userService";
import freelancerService from "@/api/freelancerService";
import experienceService from "@/api/experienceService";
import skillService from "@/api/skillService";
import projectsService from "@/api/projectsService";
import api from "@/api/axiosConfig";
import cvService from "@/api/cvService";
import { useSearchParams } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import type { User } from "@/api/userService";
import type { Freelancer } from "@/api/freelancerService";
import type { TranslationType } from "@/locales/types";

const TABS = ["profile", "experience", "education", "portfolio", "cv", "security"];

interface IncompleteField {
  name: keyof TranslationType;
  tab: string;
}

const Settings = () => {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab") || "";
  const activeTab = TABS.includes(requested) ? requested : "profile";
  const setActiveTab = (tab: string) => setParams(tab === "profile" ? {} : { tab }, { replace: true });
  const [openTour, setOpenTour] = useState(false);
  const [completionPercentage, setCompletionPercentage] = useState<number>(0);
  const [incompleteFields, setIncompleteFields] = useState<IncompleteField[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAllData = async () => {
      setLoading(true);
      try {
        const userInfoStr = localStorage.getItem("userInfo");
        const userInfo = userInfoStr ? JSON.parse(userInfoStr) : {};
        const userId = userInfo.userId;
        const freelancerId = userInfo.freelancerId;

        if (!userId || !freelancerId) {
          window.location.pathname = "/";
          return;
        }

        let userData: User | null = null;
        let freelancerData: Freelancer | null = null;
        let educationData: unknown[] = [];
        let experienceData: unknown[] = [];
        let skillsData: unknown[] = [];
        let projectsData: unknown[] = [];
        let cvData: unknown[] = [];

        try {
          const userResponse = await userService.getUserById(userId);
          if (userResponse.status === 200) {
            userData = userResponse.data;
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }

        try {
          const freelancerResponse = await freelancerService.getFreelancerById(freelancerId);
          if (freelancerResponse.status === 200) {
            freelancerData = freelancerResponse.data;
          }
        } catch (error) {
          console.error("Error fetching freelancer data:", error);
        }

        try {
          const educationResponse = await api.get(`/v1/educations/freelancer/${freelancerId}`);
          if (educationResponse.status === 200) {
            educationData = educationResponse.data || [];
          }
        } catch (error) {
          console.error("Error fetching education data:", error);
        }

        try {
          const experienceResponse = await experienceService.getFreelancerExperiences(freelancerId);
          if (experienceResponse.status === 200) {
            experienceData = experienceResponse.data || [];
          }
        } catch (error) {
          console.error("Error fetching experience data:", error);
        }

        try {
          const skillsResponse = await skillService.getFreelancerSkills(freelancerId);
          if (skillsResponse.status === 200) {
            skillsData = skillsResponse.data || [];
          }
        } catch (error) {
          console.error("Error fetching skills data:", error);
        }

        try {
          const projectsResponse = await projectsService.getProjectsByFreelancerId(freelancerId);
          if (projectsResponse.status === 200) {
            projectsData = projectsResponse.data || [];
          }
        } catch (error) {
          console.error("Error fetching projects data:", error);
        }

        try {
          const cvResponse = await cvService.getCVsByFreelancerId(freelancerId);
          if (cvResponse.status === 200) {
            cvData = cvResponse.data || [];
          }
        } catch (error) {
          console.error("Error fetching CV data:", error);
        }

        calculateProfileCompletion(
          userData,
          freelancerData,
          educationData,
          experienceData,
          skillsData,
          projectsData,
          cvData
        );
      } catch (error) {
        console.error("Error in fetchAllData:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, []);

  const calculateProfileCompletion = (
    profile: User | null,
    freelancerProfile: Freelancer | null,
    education: unknown[],
    experience: unknown[],
    skills: unknown[],
    projects: unknown[],
    cvs: unknown[]
  ) => {
    const fullName = profile ? `${profile.lastName || ""} ${profile.firstName || ""}`.trim() : "";
    const title = profile?.title?.trim() || "";
    const categoryName = freelancerProfile?.categoryName?.trim() || "";
    const phoneNumber = profile?.phoneNumber?.trim() || "";
    const hasLocation = Boolean(profile?.province) && Boolean(profile?.ward);
    const introduction = profile?.introduction?.trim() || "";
    const hasProfileImage = Boolean(profile?.image?.trim());
    const hourlyRate = Number(freelancerProfile?.hourlyRate) || 0;
    const hasSkills = Array.isArray(skills) && skills.length > 0;
    const hasExperience = Array.isArray(experience) && experience.length > 0;
    const hasEducation = Array.isArray(education) && education.length > 0;
    const hasProjects = Array.isArray(projects) && projects.length > 0;
    const hasCVs = Array.isArray(cvs) && cvs.length > 0;

    const requiredFields: { name: keyof TranslationType; value: boolean; tab: string }[] = [
      { name: "settings.f.fullName", value: Boolean(fullName), tab: "profile" },
      { name: "settings.f.title", value: Boolean(title), tab: "profile" },
      { name: "settings.f.field", value: Boolean(categoryName), tab: "profile" },
      { name: "settings.f.phone", value: Boolean(phoneNumber), tab: "profile" },
      { name: "settings.f.location", value: hasLocation, tab: "profile" },
      { name: "settings.f.intro", value: Boolean(introduction), tab: "profile" },
      { name: "settings.f.avatar", value: hasProfileImage, tab: "profile" },
      { name: "settings.f.rate", value: hourlyRate > 0, tab: "profile" },
      { name: "settings.f.skills", value: hasSkills, tab: "profile" },
      { name: "settings.f.experience", value: hasExperience, tab: "experience" },
      { name: "settings.f.education", value: hasEducation, tab: "education" },
      { name: "settings.f.projects", value: hasProjects, tab: "portfolio" },
      { name: "settings.f.cv", value: hasCVs, tab: "cv" },
    ];

    const incomplete = requiredFields
      .filter((field) => !field.value)
      .map((field) => ({
        name: field.name,
        tab: field.tab,
      }));

    const completedCount = requiredFields.length - incomplete.length;
    const percentage = Math.round((completedCount / requiredFields.length) * 100);

    setIncompleteFields(incomplete);
    setCompletionPercentage(percentage);
  };

  const refs = {
    tabsRef1: useRef<HTMLDivElement>(null),
    tabsRef: useRef<HTMLDivElement>(null),
    profileRef: useRef<HTMLButtonElement>(null),
    experienceRef: useRef<HTMLButtonElement>(null),
    educationRef: useRef<HTMLButtonElement>(null),
    portfolioRef: useRef<HTMLButtonElement>(null),
    cvRef: useRef<HTMLButtonElement>(null),
    securityRef: useRef<HTMLButtonElement>(null),
  };

  const items = [
    { value: "profile", label: t("settings.tabProfile"), ref: refs.profileRef },
    { value: "experience", label: t("fDetail.tabExperience"), ref: refs.experienceRef },
    { value: "education", label: t("fDetail.tabEducation"), ref: refs.educationRef },
    { value: "portfolio", label: t("settings.tabProjects"), ref: refs.portfolioRef },
    { value: "cv", label: t("cv.heading"), ref: refs.cvRef },
    { value: "security", label: t("clientProfile.tabSecurity"), ref: refs.securityRef },
  ];

  return (
    <div className="bg-background">
      <div ref={refs.tabsRef1} className="container py-8 lg:py-10">
        <WorkspaceHeader title={t("settings.title")} lead={t("ws.lead.profile")} />

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-6"
        >
          <div className="flex min-w-0 flex-col">
            {!loading && (
              <section aria-labelledby="profile-completion" className="mb-4 rounded-lg border border-border bg-card p-4">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <h2 id="profile-completion" className="text-sm font-semibold tracking-normal">
                    {t("settings.completion")}
                  </h2>
                  <span className="tabular-nums text-muted-foreground">{completionPercentage}%</span>
                </div>
                <Progress value={completionPercentage} aria-label={t("settings.completion")} className="mt-2 h-1.5 bg-muted" />
                {incompleteFields.length === 0 ? (
                  <p className="mt-2 flex items-center gap-1.5 text-[13px] text-success">
                    <CircleCheck className="h-4 w-4" aria-hidden="true" />
                    {t("settings.complete")}
                  </p>
                ) : (
                  <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
                    {incompleteFields.map((field) => (
                      <li key={field.name}>
                        <button
                          type="button"
                          onClick={() => setActiveTab(field.tab)}
                          className="min-h-[28px] text-primary-text underline underline-offset-4"
                        >
                          {t(field.name)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <TabsList
              ref={refs.tabsRef}
              className="flex h-auto w-full justify-start overflow-x-auto rounded-none border-0 border-b border-border bg-transparent p-0 shadow-none [scrollbar-width:none]"
            >
              {items.map((item) => (
                <TabsTrigger
                  key={item.value}
                  ref={item.ref}
                  value={item.value}
                  className="min-h-[44px] shrink-0 rounded-none border-b-2 border-transparent bg-transparent px-3 py-2 text-sm data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary-text data-[state=active]:shadow-none"
                >
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <div className="min-w-0">
            <TabsContent value="profile" className="mt-0">
              <Profile />
            </TabsContent>
            <TabsContent value="experience" className="mt-0">
              <Experience />
            </TabsContent>
            <TabsContent value="education" className="mt-0">
              <Education />
            </TabsContent>
            <TabsContent value="portfolio" className="mt-0">
              <Portfolio />
            </TabsContent>
            <TabsContent value="cv" className="mt-0">
              <CVManager />
            </TabsContent>
            <TabsContent value="security" className="mt-0">
              <Security />
            </TabsContent>
          </div>
        </Tabs>

        <SettingsTour refs={refs} open={openTour} setOpen={setOpenTour} />
      </div>
    </div>
  );
};

export default Settings;
