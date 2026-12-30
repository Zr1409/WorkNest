import { isAxiosError } from "axios";
import { useForm } from "react-hook-form";
import { formatPriceRange, formatVndExact } from "@/lib/currency";
import { planTotal } from "@/lib/paymentPlan";
import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { notification } from "antd";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Clock,
  Check,
  ChevronsUpDown,
  Plus,
  X,
} from "lucide-react";
import api from "@/api/axiosConfig";
import JobPlanFields, {
  EMPTY_JOB_PLAN,
  JobPlanValue,
  toJobPlanPayload,
  validateJobPlan,
} from "./JobPlanFields";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { confirmDelete } from "@/lib/confirmDelete";
import { getApiErrorMessage } from "@/lib/apiError";

enum TypePayment {
  HOURLY = "HOURLY",
  FULL = "FULL",
}

enum StatusJob {
  OPEN = "Mở",
  POSTED = "Đã đăng",
  CLOSED = "Đóng",
  PENDING = "Chờ xử lý",
  BANNED = "Bị cấm",
  DRAFT = "Bản nháp",
}

enum ScopeJob {
  SMALL = "SMALL",
  MEDIUM = "MEDIUM",
  LARGE = "LARGE",
}

interface JobCategory {
  id: number;
  categoryTitle: string;
}

interface JobSkill {
  id: number;
  skillName: string;
}

interface JobDraft {
  title: string;
  description: string;
  scope: string;
  hourWork: number | null;
  duration: number;
  jobOpportunity: boolean;
  fromPrice: number;
  toPrice: number;
  typePrice: string;
  typePayment: TypePayment;
  statusJob: StatusJob;
  clientId: number;
  categoryId: number;
  skills?: number[];
  skillIds?: number[];
}

const PostJob = () => {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const jobId = searchParams.get("id");
  const isEditMode = !!jobId;
  const [scopeOpen, setScopeOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [skills, setSkills] = useState<JobSkill[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<number[]>([]);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [skillOpen, setSkillOpen] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [newSkill, setNewSkill] = useState("");
  const [plan, setPlan] = useState<JobPlanValue>(EMPTY_JOB_PLAN);
  const [plannedAmount, setPlannedAmount] = useState<number | null>(null);

  const [jobData, setJobData] = useState<JobDraft>({
    title: "",
    description: "",
    scope: ScopeJob.SMALL,
    hourWork: null,
    duration: 30,
    jobOpportunity: false,
    fromPrice: 0,
    toPrice: 0,
    typePrice: "VND",
    typePayment: TypePayment.HOURLY,
    statusJob: StatusJob.OPEN,
    clientId: 1,
    categoryId: 0,
    skills: [],
  });

  const fetchJobDetails = useCallback(async () => {
    try {
      const response = await api.post(`/v1/jobs/getByID/${jobId}`);
      const jobDetails = response.data;
      setJobData({
        ...jobDetails,
        scope: jobDetails.scope,
      });
      setSelectedSkills(jobDetails.skillId || []);
      setPlannedAmount(planTotal(jobDetails.milestonePlan ?? []));
      setPlan({
        ...EMPTY_JOB_PLAN,
        workMode: jobDetails.workMode ?? EMPTY_JOB_PLAN.workMode,
        location: jobDetails.location ?? "",
        experienceLevel: jobDetails.experienceLevel ?? EMPTY_JOB_PLAN.experienceLevel,
        hiresNeeded: jobDetails.hiresNeeded ?? 1,
        weeklyHours: jobDetails.weeklyHours ?? null,
        expectedStart: jobDetails.expectedStart ?? "",
        expectedDurationDays: jobDetails.expectedDurationDays ?? null,
        responsibilities: jobDetails.responsibilities ?? "",
        requirements: jobDetails.requirements ?? "",
        deliverables: jobDetails.deliverables ?? "",
        acceptanceCriteria: jobDetails.acceptanceCriteria ?? "",
        benefits: jobDetails.benefits ?? "",
        milestonePlan: jobDetails.milestonePlan ?? [],
        screeningQuestions: jobDetails.screeningQuestions ?? [],
      });
    } catch {
      notification.error({
        message: t("common.error"),
        description: t("postJob.loadJobError"),
      });
    }
  }, [jobId, t]);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await api.get("/v1/categories");
      setCategories(response.data);
    } catch {
      notification.error({
        message: t("common.error"),
        description: t("postJob.loadCategoriesError"),
      });
    }
  }, [t]);

  const fetchSkills = useCallback(async () => {
    try {
      const response = await api.get("/v1/jobs/skills");
      setSkills(response.data);
    } catch {
      notification.error({
        message: t("common.error"),
        description: t("postJob.loadSkillsError"),
      });
    }
  }, [t]);

  useEffect(() => {
    void fetchCategories();
    void fetchSkills();
    if (isEditMode) void fetchJobDetails();
  }, [fetchCategories, fetchSkills, fetchJobDetails, isEditMode]);

  const handleCreateCategory = async () => {
    if (!newCategory.trim()) return;

    try {
      const response = await api.post("/v1/categories", {
        categoryTitle: newCategory.trim(),
      });

      const newCategoryData = response.data;
      setCategories((prev) => [...prev, newCategoryData]);
      setJobData((prev) => ({ ...prev, categoryId: newCategoryData.id }));
      setNewCategory("");
      setCategoryOpen(false);
      notification.success({
        message: t("common.success"),
        description: t("postJob.categoryAdded"),
      });
    } catch {
      notification.error({
        message: t("common.error"),
        description: t("postJob.categoryAddError"),
      });
    }
  };

  const handleCreateSkill = async () => {
    if (!newSkill.trim()) return;

    try {
      const response = await api.post("/v1/jobs/skills", {
        skillName: newSkill.trim(),
      });

      const newSkillData = response.data;
      setSkills((prev) => [...prev, newSkillData]);
      setSelectedSkills((prev) => [...prev, newSkillData.id]);
      setNewSkill("");
      setSkillOpen(false);
      notification.success({
        message: t("common.success"),
        description: t("postJob.skillAdded"),
      });
    } catch {
      notification.error({
        message: t("common.error"),
        description: t("postJob.skillAddError"),
      });
    }
  };

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const stages = [t("postJob.infoTitle"), t("postJob.skillsTitle"), t("postJob.review")];
  const { register, trigger, formState: { errors } } = useForm<{ title: string }>({
    values: { title: jobData.title },
  });
  const go = (next: number) => {
    setStep(next);
    requestAnimationFrame(() => document.getElementById("job-stage")?.focus());
  };
  const validateJobData = (data: Partial<JobDraft>, basicsOnly = false): boolean => {
    if (!data.title?.trim()) {
      notification.error({
        message: t("common.error"),
        description: t("postJob.needTitle"),
      });
      return false;
    }
    if (!data.scope?.trim()) {
      notification.error({
        message: t("common.error"),
        description: t("postJob.needScope"),
      });
      return false;
    }
    if (!data.hourWork) {
      notification.error({
        message: t("common.error"),
        description: t("postJob.needHours"),
      });
      return false;
    }
    if (
      !data.fromPrice ||
      !data.toPrice ||
      !Number.isSafeInteger(data.fromPrice) || !Number.isSafeInteger(data.toPrice) ||
      data.fromPrice <= 0 ||
      data.toPrice <= 0
    ) {
      notification.error({
        message: t("common.error"),
        description: t("postJob.invalidBudget"),
      });
      return false;
    }
    if (data.fromPrice > data.toPrice) {
      notification.error({
        message: t("common.error"),
        description: t("postJob.budgetOrder"),
      });
      return false;
    }
    if (!data.categoryId || data.categoryId === 0) {
      notification.error({
        message: t("common.error"),
        description: t("postJob.needCategory"),
      });
      return false;
    }
    if (basicsOnly) return true;
    if (selectedSkills.length === 0) {
      notification.error({
        message: t("common.error"),
        description: t("postJob.needSkill"),
      });
      return false;
    }
    const planError = validateJobPlan(plan, plannedAmount ?? data.toPrice, data.fromPrice, data.toPrice);
    if (planError) {
      notification.error({ message: t("common.error"), description: planError });
      return false;
    }
    return true;
  };

  const navigate = useNavigate();

  const handleSubmit = async (data: JobDraft) => {
    const userInfo = JSON.parse(localStorage.getItem("userInfo") || "{}") as { clientId?: number };
    if (!userInfo.clientId) {
      navigate("/");
      return;
    }
    const submitData = {
      ...data,
      ...toJobPlanPayload(plan, plannedAmount ?? data.toPrice),
      skillId: selectedSkills,
      clientId: userInfo.clientId,
    };

    if (!validateJobData(submitData)) {
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      if (isEditMode) {
        await api.put(`/v1/jobs/update/${jobId}`, submitData);
        if (jobData.statusJob === StatusJob.DRAFT && data.statusJob === StatusJob.CLOSED) {
          notification.success({
            message: t("common.success"),
            description: t("postJob.draftDeleted"),
          });
          window.location.href = "/client/post-job";
        } else {
          notification.success({
            message: t("common.success"),
            description: t("postJob.updated"),
          });
        }
      } else {
        const response = await api.post("/v1/jobs/createJob", submitData);
        if (data.statusJob == StatusJob.DRAFT) {
          notification.success({
            message: t("common.success"),
            description: t("postJob.draftSaved"),
          });
        } else {
          notification.success({
            message: t("common.success"),
            description: t("postJob.posted"),
          });
          api.post(`/v1/jobs/notify_by_email?jobId=${response.data.jobId}`);
          navigate(`/jobs/${response.data.jobId}`);
        }

        setJobData({
          title: "",
          description: "",
          scope: "",
          hourWork: null,
          duration: 30,
          jobOpportunity: false,
          fromPrice: 0,
          toPrice: 0,
          typePrice: "VND",
          typePayment: TypePayment.HOURLY,
          statusJob: StatusJob.OPEN,
          clientId: userInfo.clientId,
          categoryId: 0,
          skillIds: [],
        });
        setSelectedSkills([]);
        setPlan(EMPTY_JOB_PLAN);
        setPlannedAmount(null);
        setStep(0);
      }
    } catch (error: unknown) {
      if (isAxiosError(error) && error.response?.status === 400) {
        const fields = error.response.data;
        if (fields && typeof fields === "object") {
          const invalid = ["title", "description", "hourWork", "fromPrice", "toPrice"]
            .filter(key => typeof fields[key] === "string");
          if (invalid.length) {
            setFieldErrors(Object.fromEntries(invalid.map(key => [key, fields[key]])));
            go(0);
            requestAnimationFrame(() => document.getElementById("job-" + invalid[0])?.focus());
            return;
          }
        }
      }
      notification.error({
        message: t("common.error"),
        description:
          getApiErrorMessage(error) ||
          (isEditMode
            ? t("postJob.updateError")
            : t("postJob.postError")),
      });
      console.error("Error handling job:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader photo="employer"
        className="mb-5"
        back={{ to: "/client/posted-jobs", label: t("postedJobs.title") }}
        title={isEditMode ? t("postJob.editTitle") : t("postedJobs.newPost")}
        lead={t("ws.lead.post")}
      />
      <Card className="rounded-2xl p-4 shadow-none sm:p-8">
        <div className="space-y-8" onChange={() => setFieldErrors({})}>
          <ol id="job-stage" tabIndex={-1} className="grid scroll-mt-24 grid-cols-3 gap-2">
            {stages.map((label, i) => (
              <li key={label} aria-current={step === i ? "step" : undefined}
                className={`border-t-4 pt-2 text-sm font-semibold ${i <= step ? "border-primary text-primary-text" : "border-border text-muted-foreground"}`}>
                {i + 1}. {label}
              </li>
            ))}
          </ol>
          <div hidden={step !== 0} className="space-y-6">
            <h2 className="text-[22px] font-bold leading-8">{t("postJob.infoTitle")}</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  {t("postJob.titleLabel")}
                </label>
                <Input aria-label={t("postJob.titleLabel")}
                  placeholder={t("postJob.titlePlaceholder")}
                  {...register("title", {
                    validate: value => !!value?.trim() || t("postJob.needTitle"),
                    onChange: e => setJobData({ ...jobData, title: e.target.value }),
                  })}
                  aria-invalid={!!errors.title || !!fieldErrors.title}
                  id="job-title" aria-describedby={fieldErrors.title ? "error-title" : undefined}
                  value={jobData.title}
                  required
                />
                {fieldErrors.title && <p role="alert" id="error-title" className="text-sm text-destructive">{fieldErrors.title}</p>}
                {errors.title && <p role="alert" className="text-sm text-destructive">{errors.title.message}</p>}
              </div>

              {/* {isEditMode && (
                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        Trạng thái *
                                    </label>
                                    <Popover open={statusOpen} onOpenChange={setStatusOpen}>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                role="combobox"
                                                aria-expanded={statusOpen}
                                                className="h-12 w-full justify-between rounded-md px-3.5 text-[15px] font-normal shadow-none"
                                            >
                                                {jobData.statusJob || "Chọn trạng thái"}
                                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-full p-0">
                                            <Command>
                                                <CommandList>
                                                    {Object.values(StatusJob).map((status) => (
                                                        <CommandItem
                                                            key={status}
                                                            value={status}
                                                            onSelect={() => {
                                                                setJobData({ ...jobData, statusJob: status });
                                                                setStatusOpen(false);
                                                            }}
                                                        >
                                                            <Check
                                                                className={`mr-2 h-4 w-4 ${jobData.statusJob === status ? "opacity-100" : "opacity-0"
                                                                    }`}
                                                            />
                                                            {status}
                                                        </CommandItem>
                                                    ))}
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                </div>
                            )} */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    {t("postJob.categoryLabel")}
                  </label>
                  <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
                    <PopoverTrigger asChild>
                      <Button aria-description={t("postJob.categoryLabel")}
                        variant="outline"
                        role="combobox"
                        aria-expanded={categoryOpen}
                        className="h-12 w-full justify-between rounded-md px-3.5 text-[15px] font-normal shadow-none"
                      >
                        {jobData.categoryId
                          ? categories.find(
                            (category) => category.id === jobData.categoryId
                          )?.categoryTitle
                          : t("postJob.chooseCategory")}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
                      <Command className="w-full">
                        <CommandInput
                          placeholder={t("postJob.searchCategory")}
                          value={newCategory}
                          onValueChange={setNewCategory}
                          className="w-full"
                        />
                        <CommandList className="w-full">
                          <CommandEmpty>
                            <Button
                              type="button"
                              variant="ghost"
                              className="w-full justify-start"
                              onClick={handleCreateCategory}
                            >
                              <Plus className="mr-2 h-4 w-4" />
                              {t("postJob.addNamed").replace("{name}", newCategory)}
                            </Button>
                          </CommandEmpty>
                          <CommandGroup className="w-full">
                            {categories.map((category) => (
                              <CommandItem
                                key={category.id}
                                value={category.categoryTitle}
                                className="w-full"
                                onSelect={() => {
                                  setJobData({
                                    ...jobData,
                                    categoryId: category.id,
                                  });
                                  setCategoryOpen(false);
                                }}
                              >
                                <Check
                                  className={`mr-2 h-4 w-4 ${jobData.categoryId === category.id
                                      ? "opacity-100"
                                      : "opacity-0"
                                    }`}
                                />
                                {category.categoryTitle}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    {t("postJob.scopeLabel")}
                  </label>
                  <Popover open={scopeOpen} onOpenChange={setScopeOpen}>
                    <PopoverTrigger asChild>
                      <Button aria-description={t("postJob.scopeLabel")}
                        variant="outline"
                        role="combobox"
                        aria-expanded={scopeOpen}
                        className="h-12 w-full justify-between rounded-md px-3.5 text-[15px] font-normal shadow-none">
                        {
                          !jobData.scope ? t("postJob.chooseScope")
                            : jobData.scope === "SMALL" ? t("postJob.scopeSmall")
                              : jobData.scope === "MEDIUM" ? t("postJob.scopeMedium")
                                : t("postJob.scopeLarge")
                        }
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
                      <Command className="w-full">
                        <CommandList className="w-full">
                          {Object.values(ScopeJob).map((scope) => (
                            <CommandItem
                              key={scope}
                              value={scope}
                              className="w-full"
                              onSelect={() => {
                                setJobData({ ...jobData, scope });
                                setScopeOpen(false);
                              }}
                            >
                              <Check
                                className={`mr-2 h-4 w-4 ${jobData.scope === scope
                                    ? "opacity-100"
                                    : "opacity-0"
                                  }`}
                              />
                              {scope === ScopeJob.SMALL
                                ? t("postJob.scopeSmall")
                                : scope === ScopeJob.MEDIUM
                                  ? t("postJob.scopeMedium")
                                  : t("postJob.scopeLarge")}
                            </CommandItem>
                          ))}
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">{t("postJob.description")}</label>
                <Textarea aria-label={t("postJob.description")}
                  placeholder={t("postJob.descriptionPlaceholder")}
                  id="job-description" aria-describedby={fieldErrors.description ? "error-description" : undefined}
                  value={jobData.description}
                  onChange={(e) =>
                    setJobData({ ...jobData, description: e.target.value })
                  }
                  required
                  className="min-h-[150px]"
                />
                {fieldErrors.description && <p role="alert" id="error-description" className="text-sm text-destructive">{fieldErrors.description}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    {t("postJob.hours")}
                  </label>
                  <div className="relative">
                    <Clock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input aria-label={t("postJob.hours")}
                      className="pl-10"
                      type="number"
                      min="0"
                      placeholder=""
                      id="job-hourWork" aria-describedby={fieldErrors.hourWork ? "error-hourWork" : undefined}
                  value={jobData.hourWork || ""}
                      onChange={(e) =>
                        setJobData({
                          ...jobData,
                          hourWork: Math.max(0, parseFloat(e.target.value)),
                        })
                      }
                    />
                  </div>
                {fieldErrors.hourWork && <p role="alert" id="error-hourWork" className="text-sm text-destructive">{fieldErrors.hourWork}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    {t("postJob.paymentType")}
                  </label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button aria-description={t("postJob.paymentType")}
                        variant="outline"
                        role="combobox"
                        className="h-12 w-full justify-between rounded-md px-3.5 text-[15px] font-normal shadow-none"
                      >
                        {jobData.typePayment === TypePayment.HOURLY
                          ? t("postJob.hourly")
                          : t("postJob.fixed")}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
                      <Command className="w-full">
                        <CommandList className="w-full">
                          <CommandItem
                            className="w-full"
                            onSelect={() =>
                              setJobData({
                                ...jobData,
                                typePayment: TypePayment.HOURLY,
                              })
                            }
                          >
                            <Check
                              className={`mr-2 h-4 w-4 ${jobData.typePayment === TypePayment.HOURLY
                                  ? "opacity-100"
                                  : "opacity-0"
                                }`}
                            />
                            {t("postJob.hourly")}
                          </CommandItem>
                          <CommandItem
                            className="w-full"
                            onSelect={() =>
                              setJobData({
                                ...jobData,
                                typePayment: TypePayment.FULL,
                              })
                            }
                          >
                            <Check
                              className={`mr-2 h-4 w-4 ${jobData.typePayment === TypePayment.FULL
                                  ? "opacity-100"
                                  : "opacity-0"
                                }`}
                            />
                            {t("postJob.fixed")}
                          </CommandItem>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    {t("postJob.budgetFrom")}
                  </label>
                  <div className="flex items-center">
                    {/* <DollarSign className="w-5 h-5 text-muted-foreground mr-2" /> */}
                    VND
                    <Input aria-label={t("postJob.budgetFrom")}
                      className="ms-1"
                      type="number"
                      min="0"
                      placeholder="0"
                      id="job-fromPrice" aria-describedby={fieldErrors.fromPrice ? "error-fromPrice" : undefined}
                  value={jobData.fromPrice || ""}
                      onChange={(e) =>
                        setJobData({
                          ...jobData,
                          fromPrice: Math.max(0, parseFloat(e.target.value)),
                        })
                      }
                      required
                    />
                  </div>
                {fieldErrors.fromPrice && <p role="alert" id="error-fromPrice" className="text-sm text-destructive">{fieldErrors.fromPrice}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    {t("postJob.budgetTo")}
                  </label>
                  <div className="flex items-center">
                    {/* <DollarSign className="w-5 h-5 text-muted-foreground mr-2" /> */}
                    VND
                    <Input aria-label={t("postJob.budgetTo")}
                      className="ms-1"
                      type="number"
                      min="0"
                      placeholder="0"
                      id="job-toPrice" aria-describedby={fieldErrors.toPrice ? "error-toPrice" : undefined}
                  value={jobData.toPrice || ""}
                      onChange={(e) =>
                        setJobData({
                          ...jobData,
                          toPrice: Math.max(0, parseFloat(e.target.value)),
                        })
                      }
                      required
                    />
                  </div>
                {fieldErrors.toPrice && <p role="alert" id="error-toPrice" className="text-sm text-destructive">{fieldErrors.toPrice}</p>}
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="jobOpportunity"
                  checked={jobData.jobOpportunity}
                  onCheckedChange={(checked) =>
                    setJobData({
                      ...jobData,
                      jobOpportunity: checked as boolean,
                    })
                  }
                />
                <label
                  htmlFor="jobOpportunity"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  {t("postJob.longTerm")}
                </label>
              </div>
            </div>
          </div>

          <div hidden={step !== 1} className="space-y-4">
            <h2 className="text-[22px] font-bold leading-8">{t("postJob.skillsTitle")}</h2>
            <Popover open={skillOpen} onOpenChange={setSkillOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={skillOpen}
                  className="h-12 w-full justify-between rounded-md px-3.5 text-[15px] font-normal shadow-none"
                >
                  {t("postJob.addSkill")}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0 w-[var(--radix-popover-trigger-width)] p-0">
                <Command>
                  <CommandInput
                    placeholder={t("postJob.searchSkill")}
                    value={newSkill}
                    onValueChange={setNewSkill}
                  />
                  <CommandList>
                    <CommandEmpty>
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full justify-start"
                        onClick={handleCreateSkill}
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        {t("postJob.addNamed").replace("{name}", newSkill)}
                      </Button>
                    </CommandEmpty>
                    <CommandGroup>
                      {skills.map((skill) => (
                        <CommandItem
                          key={skill.id}
                          value={skill.skillName}
                          onSelect={() => {
                            setSelectedSkills((prev) =>
                              prev.includes(skill.id)
                                ? prev.filter((id) => id !== skill.id)
                                : [...prev, skill.id]
                            );
                            setSkillOpen(false);
                          }}
                        >
                          <Check
                            className={`mr-2 h-4 w-4 ${selectedSkills.includes(skill.id)
                                ? "opacity-100"
                                : "opacity-0"
                              }`}
                          />
                          {skill.skillName}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            <div className="flex flex-wrap gap-2 mt-4">
              {selectedSkills.map((skillId) => {
                const skill = skills.find((s) => s.id === skillId);
                return skill ? (
                  <button
                    key={skill.id}
                    type="button"
                    aria-label={`${t("clientProfile.delete")}: ${skill.skillName}`}
                    className="inline-flex min-h-8 items-center rounded-sm border border-input px-2.5 text-sm hover:border-destructive"
                    onClick={() =>
                      setSelectedSkills((prev) =>
                        prev.filter((id) => id !== skill.id)
                      )
                    }
                  >
                    {skill.skillName}
                    <X className="ml-1 h-3 w-3" aria-hidden="true" />
                  </button>
                ) : null;
              })}
            </div>
          </div>

          <div hidden={step !== 1}>
            <JobPlanFields value={plan} onChange={setPlan} min={jobData.fromPrice} max={jobData.toPrice}
              totalBudget={plannedAmount ?? jobData.toPrice} onBudgetChange={setPlannedAmount} />
          </div>
          {step === 2 && (
            <article className="space-y-4 rounded-xl border bg-muted/40 p-5 [overflow-wrap:anywhere]">
              <h2 className="font-display text-2xl font-bold">{jobData.title}</h2>
              <p className="font-semibold tabular-nums text-primary-text">{formatPriceRange(jobData.fromPrice, jobData.toPrice)}</p>
              {!!plan.milestonePlan?.length && (
                <p className="text-sm">{t("jobPlan.planTotal")} <strong>{formatVndExact(plannedAmount ?? jobData.toPrice)}</strong></p>
              )}
              <p>{jobData.scope} · {skills.filter(item => selectedSkills.includes(item.id)).map(item => item.skillName).join(", ")}</p>
              <p className="max-w-reading whitespace-pre-line">{jobData.description}</p>
            </article>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
            {isEditMode && jobData.statusJob == StatusJob.DRAFT && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive"
                  onClick={(e) => {
                    e.preventDefault();
                    confirmDelete(() => handleSubmit({ ...jobData, statusJob: StatusJob.CLOSED }));
                  }}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? t("postJob.deletingDraft") : t("postJob.deleteDraft")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSubmit({ ...jobData, statusJob: StatusJob.DRAFT });
                  }}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? t("postJob.saving") : t("postJob.keepDraft")}
                </Button>
              </>
            )}
            {!isEditMode && (
              <Button
                type="button"
                variant="outline"
                onClick={(e) => {
                  e.preventDefault();
                  handleSubmit({ ...jobData, statusJob: StatusJob.DRAFT });
                }}
                disabled={isSubmitting}
              >
                {isSubmitting ? t("postJob.saving") : t("postJob.saveDraft")}
              </Button>
            )}

            {step > 0 && <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => go(step - 1)}>{t("common.back")}</Button>}
            {step < 2 ? (
              <Button type="button" disabled={isSubmitting} onClick={async () => {
                if (step === 0 && !await trigger("title", { shouldFocus: true })) return;
                if (validateJobData(jobData, step === 0)) go(step + 1);
              }}>{step === 0 ? t("postJob.next") : t("postJob.review")}</Button>
            ) : <Button
              className="hover:bg-primary-700"
              type="button"
              disabled={isSubmitting}
              onClick={(e) => {
                e.preventDefault();
                const keepStatus = isEditMode && jobData.statusJob !== StatusJob.DRAFT;
                handleSubmit({ ...jobData, statusJob: keepStatus ? jobData.statusJob : StatusJob.OPEN });
              }}
            >
              {isSubmitting
                ? t("postJob.processing")
                : isEditMode && jobData.statusJob != StatusJob.DRAFT
                  ? t("postJob.update")
                  : t("postJob.publish")}
            </Button>}
          </div>
        </div>
      </Card>
    </div>
  );
};

export default PostJob;
