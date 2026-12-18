import { useState, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import FadeInWhenVisible from "@/components/animations/FadeInWhenVisible";
import { Plus, Trash2, Loader2, Atom } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import experienceService, { Experience } from "@/api/experienceService";
import { notification } from "antd";
import { Checkbox } from "@/components/ui/checkbox";
import LoadingEffect from "@/components/ui/LoadingEffect";
import { confirmDelete } from "@/lib/confirmDelete";

const ExperienceComponent = () => {
  const { t } = useLanguage();
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [originalExperiences, setOriginalExperiences] = useState<Experience[]>(
    []
  );
  const [loading] = useState<boolean>(false);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [savingIds, setSavingIds] = useState<number[]>([]);
  const [currentlyWorking, setCurrentlyWorking] = useState<
    Record<number, boolean>
  >({});

  const freelancerId = JSON.parse(
    localStorage.getItem("userInfo") || "{}"
  ).freelancerId;

  const fetchExperiences = useCallback(async () => {
    try {
      setInitialLoading(true);
      const response = await experienceService.getFreelancerExperiences(
        freelancerId
      );
      if (response.status === 200 && response.data) {
        setExperiences(response.data);
        setOriginalExperiences(JSON.parse(JSON.stringify(response.data)));

        const workingState: Record<number, boolean> = {};
        response.data.forEach((exp: Experience) => {
          workingState[exp.id || 0] = exp.endDate === null;
        });
        setCurrentlyWorking(workingState);
      }
    } catch (error) {
      console.error("Error fetching experiences:", error);
      notification.error({
        message: t("common.error"),
        description:
          t("exp.loadError"),
      });
    } finally {
      setInitialLoading(false);
    }
  }, [freelancerId, t]);

  useEffect(() => {
    void fetchExperiences();
  }, [fetchExperiences]);
  const isExperienceModified = (experience: Experience): boolean => {
    if (!experience.id) return true;

    const original = originalExperiences.find(
      (exp) => exp.id === experience.id
    );
    if (!original) return true;

    return (
      experience.companyName !== original.companyName ||
      experience.position !== original.position ||
      experience.startDate !== original.startDate ||
      experience.endDate !== original.endDate ||
      experience.description !== original.description
    );
  };

  const addExperience = () => {
    const currentDate = new Date().toISOString().split("T")[0];
    const newId = -Date.now();

    const newExperience: Experience = {
      id: newId,
      companyName: t("exp.newCompany"),
      position: t("exp.newPosition"),
      startDate: currentDate,
      endDate: null,
      description: "",
      status: "active",
      freelancerId: freelancerId,
    };

    setExperiences([...experiences, newExperience]);
    setCurrentlyWorking((prev) => ({ ...prev, [newId]: false }));
  };

  const removeExperience = async (id: number) => {
    if (id < 0) {
      setExperiences(experiences.filter((exp) => exp.id !== id));
      return;
    }

    try {
      setSavingIds((prev) => [...prev, id]);
      const response = await experienceService.deleteExperience(id);
      if (response.status === 200 && response.data) {
        setExperiences(experiences.filter((exp) => exp.id !== id));
        setOriginalExperiences(
          originalExperiences.filter((exp) => exp.id !== id)
        );
        notification.success({
          message: t("common.success"),
          description: t("exp.deleted"),
        });
      }
    } catch (error) {
      console.error("Error removing experience:", error);
      notification.error({
        message: t("common.error"),
        description:
          t("exp.deleteError"),
      });
    } finally {
      setSavingIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  const updateExperienceField = (
    id: number,
    field: string,
    value: string | null
  ) => {
    if (
      value === "" &&
      ["companyName", "position", "startDate"].includes(field)
    ) {
      const updatedExperiences = experiences.map((exp) =>
        exp.id === id ? { ...exp, [field]: value } : exp
      );
      setExperiences(updatedExperiences);

      return;
    }

    const updatedExperiences = experiences.map((exp) =>
      exp.id === id ? { ...exp, [field]: value } : exp
    );

    setExperiences(updatedExperiences);
  };

  const handleCurrentlyWorkingChange = (id: number, checked: boolean) => {
    setCurrentlyWorking((prev) => ({ ...prev, [id]: checked }));

    if (checked) {
      updateExperienceField(id, "endDate", null);
    } else {
      const currentDate = new Date().toISOString().split("T")[0];
      updateExperienceField(id, "endDate", currentDate);
    }
  };

  const saveExperience = async (id: number) => {
    const experience = experiences.find((exp) => exp.id === id);
    if (!experience) return;

    if (
      !experience.companyName ||
      !experience.position ||
      !experience.startDate
    ) {
      notification.error({
        message: t("common.error"),
        description:
          t("exp.required"),
      });
      return;
    }

    try {
      setSavingIds((prev) => [...prev, id]);
      let response;
      if (id < 0) {
        const newExperienceData = {
          companyName: experience.companyName,
          position: experience.position,
          startDate: experience.startDate,
          endDate: experience.endDate,
          description: experience.description,
          status: experience.status,
          freelancerId: freelancerId,
        };

        response = await experienceService.createExperience(newExperienceData);

        if (response.status === 201 && response.data) {
          setExperiences((prev) =>
            prev.map((exp) => (exp.id === id ? response.data : exp))
          );
          setOriginalExperiences((prev) => [...prev, response.data]);

          notification.success({
            message: t("common.success"),
            description: t("exp.added"),
          });
        }
      } else {
        const updateData = {
          companyName: experience.companyName,
          position: experience.position,
          startDate: experience.startDate,
          endDate: experience.endDate,
          description: experience.description,
          status: experience.status,
        };

        response = await experienceService.updateExperience(id, updateData);

        if (response.status === 200 && response.data) {
          setOriginalExperiences((prev) =>
            prev.map((exp) => (exp.id === id ? response.data : exp))
          );

          notification.success({
            message: t("common.success"),
            description: t("exp.updated"),
          });
        }
      }
    } catch (error) {
      console.error("Error saving experience:", error);
      notification.error({
        message: t("common.error"),
        description:
          t("exp.saveError"),
      });
    } finally {
      setSavingIds((prev) => prev.filter((itemId) => itemId !== id));
    }
  };

  if (initialLoading) {
    return <LoadingEffect />;
  }

  return (
    <div className="space-y-6">
      {experiences.length === 0 && (
        <div className="text-center py-12">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
            <Atom className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-medium mb-2">
            {t("exp.emptyTitle")}
          </h3>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            {t("exp.emptyDesc")}
          </p>
        </div>
      )}
      {experiences.map((experience, index) => {
        const isSaving = savingIds.includes(experience.id || 0);
        const isModified = isExperienceModified(experience);

        return (
          <FadeInWhenVisible key={experience.id} delay={index * 0.1}>
            <Card className="p-6">
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Atom className="w-5 h-5 text-primary" />
                  <h3 className="text-lg font-semibold">
                    {t("Workexperience")}
                  </h3>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    className="hover:bg-primary-700"
                    onClick={() => saveExperience(experience.id || 0)}
                    disabled={isSaving || !isModified}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {t("postJob.saving")}
                      </>
                    ) : (
                      t("exp.save")
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="border border-input bg-card text-destructive hover:bg-destructive/10"
                    aria-label={t("clientProfile.delete")}
                    onClick={() =>
                      experience.id && confirmDelete(() => removeExperience(experience.id as number))
                    }
                    disabled={isSaving}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("Company")}</label>
                  <Input aria-label={t("Company")}
                    value={experience.companyName || ""}
                    onChange={(e) =>
                      experience.id &&
                      updateExperienceField(
                        experience.id,
                        "companyName",
                        e.target.value
                      )
                    }
                    placeholder={t("exp.companyPh")}
                    disabled={isSaving}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("Position")}</label>
                  <Input aria-label={t("Position")}
                    value={experience.position || ""}
                    onChange={(e) =>
                      experience.id &&
                      updateExperienceField(
                        experience.id,
                        "position",
                        e.target.value
                      )
                    }
                    placeholder={t("exp.positionPh")}
                    disabled={isSaving}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    {t("Startdate")}
                  </label>
                  <Input aria-label={t("Startdate")}
                    type="date"
                    value={experience.startDate}
                    onChange={(e) =>
                      experience.id &&
                      updateExperienceField(
                        experience.id,
                        "startDate",
                        e.target.value
                      )
                    }
                    disabled={isSaving}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("Enddate")}</label>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id={`currently-working-${experience.id}`}
                      checked={currentlyWorking[experience.id || 0] || false}
                      onCheckedChange={(checked) =>
                        experience.id &&
                        handleCurrentlyWorkingChange(
                          experience.id,
                          checked as boolean
                        )
                      }
                      disabled={isSaving}
                    />
                    <label
                      htmlFor={`currently-working-${experience.id}`}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      {t("exp.currentlyWorking")}
                    </label>
                  </div>
                  <div className="space-y-2">
                    {!currentlyWorking[experience.id || 0] && (
                      <Input
                        aria-label={t("Enddate")}
                        type="date"
                        value={experience.endDate || ""}
                        onChange={(e) =>
                          experience.id &&
                          updateExperienceField(
                            experience.id,
                            "endDate",
                            e.target.value
                          )
                        }
                        disabled={
                          isSaving || currentlyWorking[experience.id || 0]
                        }
                      />
                    )}

                    {currentlyWorking[experience.id || 0] && (
                      <Input type="text" value={t("fDetail.present")} disabled={true} />
                    )}
                  </div>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <label className="text-sm font-medium">
                    {t("Jobdescription")}
                  </label>
                  <Textarea aria-label={t("Jobdescription")}
                    value={experience.description || ""}
                    onChange={(e) =>
                      experience.id &&
                      updateExperienceField(
                        experience.id,
                        "description",
                        e.target.value
                      )
                    }
                    placeholder={t("exp.descriptionPh")}
                    rows={4}
                    disabled={isSaving}
                  />
                </div>
              </div>
            </Card>
          </FadeInWhenVisible>
        );
      })}

      <FadeInWhenVisible delay={experiences.length * 0.1}>
        <Button
          className="w-full hover:bg-primary-700"
          onClick={addExperience}
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
              {t("postJob.processing")}
            </>
          ) : (
            <>
              <Plus className="w-4 h-4 mr-2" />
              {t("Moreworkexperience")}
            </>
          )}
        </Button>
      </FadeInWhenVisible>
    </div>
  );
};

export default ExperienceComponent;
