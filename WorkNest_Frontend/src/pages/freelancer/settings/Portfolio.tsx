import { useState, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import FadeInWhenVisible from "@/components/animations/FadeInWhenVisible";
import { Plus, Link as LinkIcon, Trash2, Upload } from "lucide-react";
import { notification } from "antd";
import projectsService, { Project } from "@/api/projectsService";
import LoadingEffect from "@/components/ui/LoadingEffect";
import { useLanguage } from "@/contexts/LanguageContext";
import { confirmDelete } from "@/lib/confirmDelete";

interface PortfolioItem extends Project {
  technologies: string[];
}

const Portfolio = () => {
  const { t } = useLanguage();
  const [projects, setProjects] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const freelancerId = JSON.parse(
    localStorage.getItem("userInfo") || "{}"
  ).freelancerId;

  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      const response = await projectsService.getProjectsByFreelancerId(
        freelancerId
      );
      if (response.data) {
        const transformedProjects = response.data.map((project) => ({
          ...project,
          technologies: project.tech.split(",").map((tech) => tech.trim()),
        }));
        setProjects(transformedProjects);
      }
    } catch (error) {
      console.error("Lỗi khi tải dự án:", error);
      notification.error({
        message: t("common.error"),
        description: t("pf.loadError"),
      });
    } finally {
      setLoading(false);
    }
  }, [freelancerId, t]);

  useEffect(() => {
    void fetchProjects();
  }, [fetchProjects]);

  const addProject = () => {
    const newProject = {
      id: 0,
      title: "",
      description: "",
      link: "",
      tech: "",
      image: "",
      freelancerId,
      technologies: [],
    };
    setProjects([...projects, newProject]);
  };

  const removeProject = async (id) => {
    try {
      if (id > 0) {
        await projectsService.deleteProject(id);
        notification.success({
          message: t("common.success"),
          description: t("pf.deleted"),
        });
      }
      setProjects(projects.filter((project) => project.id !== id));
    } catch (error) {
      console.error("Lỗi khi xóa dự án:", error);
      notification.error({
        message: t("common.error"),
        description: t("pf.deleteError"),
      });
    }
  };

  const updateProject = (id, field, value) => {
    setProjects(
      projects.map((project) => {
        if (project.id === id) {
          const updatedProject = { ...project, [field]: value };

          if (field === "technologies" && Array.isArray(value)) {
            updatedProject.tech = value.join(", ");
          }

          return updatedProject;
        }
        return project;
      })
    );
  };

  const handleImageUpload = async (id, file) => {
    try {
      setSubmitting(true);
      const project = projects.find((p) => p.id === id);

      let imageUrl;
      if (project && project.image) {
        imageUrl = await projectsService.updateImage(project.image, file, "worknest_projects");
      } else {
        imageUrl = await projectsService.uploadImage(file, "worknest_projects");
      }

      updateProject(id, "image", imageUrl);

      notification.success({
        message: t("common.success"),
        description: t("pf.uploaded"),
      });
    } catch (error) {
      console.error("Lỗi khi tải ảnh lên:", error);
      notification.error({
        message: t("common.error"),
        description: t("pf.uploadError"),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const saveProject = async (project) => {
    try {
      setSubmitting(true);

      const projectData = {
        title: project.title,
        tech: project.tech,
        description: project.description,
        link: project.link,
        image: project.image,
        freelancerId: project.freelancerId,
      };

      let response;
      if (project.id > 0) {
        response = await projectsService.updateProject(project.id, projectData);
      } else {
        response = await projectsService.createProject(projectData);

        if (response.data) {
          setProjects(
            projects.map((p) =>
              p.id === project.id
                ? { ...response.data, technologies: project.technologies }
                : p
            )
          );
        }
      }

      notification.success({
        message: t("common.success"),
        description: t("pf.saved"),
      });
    } catch (error) {
      console.error("Lỗi khi lưu dự án:", error);
      notification.error({
        message: t("common.error"),
        description: t("pf.saveError"),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = (id, e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageUpload(id, file);
    }
  };

  if (loading) {
    return <LoadingEffect />;
  }

  return (
    <div className="space-y-6">
      {projects.length === 0 && (
        <div className="text-center py-12">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
            <LinkIcon className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-medium mb-2">{t("pf.emptyTitle")}</h3>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            {t("pf.emptyDesc")}
          </p>
        </div>
      )}
      {projects.map((project, index) => (
        <FadeInWhenVisible key={project.id} delay={index * 0.1}>
          <Card className="p-6">
            <div className="flex items-start justify-between mb-6">
              <h3 className="text-lg font-semibold">{t("settings.tabProjects")}</h3>
              <div className="flex space-x-2">
                <Button
                  className="hover:bg-primary-700"
                  onClick={() => saveProject(project)}
                  disabled={submitting}
                >
                  {t("exp.save")}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="border border-input bg-card text-destructive hover:bg-destructive/10"
                  aria-label={t("clientProfile.delete")}
                  onClick={() => confirmDelete(() => removeProject(project.id))}
                  disabled={submitting}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("pf.name")}</label>
                <Input aria-label={t("pf.name")}
                  value={project.title}
                  onChange={(e) =>
                    updateProject(project.id, "title", e.target.value)
                  }
                  placeholder={t("pf.name")}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t("pf.tech")}</label>
                <Input aria-label={t("pf.tech")}
                  value={project.technologies.join(", ")}
                  onChange={(e) =>
                    updateProject(
                      project.id,
                      "technologies",
                      e.target.value.split(",").map((tech) => tech.trim())
                    )
                  }
                  placeholder="React, Node.js, MongoDB,..."
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t("pf.link")}</label>
                <div className="relative">
                  <LinkIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input aria-label={t("pf.link")}
                    className="pl-10"
                    value={project.link}
                    onChange={(e) =>
                      updateProject(project.id, "link", e.target.value)
                    }
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t("pf.image")}</label>
                <div className="flex items-center gap-2">
                  <Input aria-label={t("pf.image")}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    id={`project-image-${project.id}`}
                    onChange={(e) => handleFileChange(project.id, e)}
                  />
                  <Button
                    variant="outline"
                    onClick={() =>
                      document
                        .getElementById(`project-image-${project.id}`)
                        ?.click()
                    }
                    disabled={submitting}
                    className="flex-1 border border-primary-300 hover:bg-primary-700"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {project.image ? t("pf.changeImage") : t("pf.uploadImage")}
                  </Button>
                  {project.image && (
                    <div className="h-10 w-10 overflow-hidden rounded border">
                      <img
                        src={project.image}
                        alt={project.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium">{t("pf.description")}</label>
                <Textarea aria-label={t("pf.description")}
                  value={project.description}
                  onChange={(e) =>
                    updateProject(project.id, "description", e.target.value)
                  }
                  placeholder={t("pf.descriptionPh")}
                  rows={4}
                />
              </div>
            </div>
          </Card>
        </FadeInWhenVisible>
      ))}

      <FadeInWhenVisible delay={projects.length * 0.1}>
        <Button
          className="w-full hover:bg-primary-700"
          onClick={addProject}
          disabled={submitting}
        >
          <Plus className="w-4 h-4 mr-2" />
          {t("pf.add")}
        </Button>
      </FadeInWhenVisible>
    </div>
  );
};

export default Portfolio;
