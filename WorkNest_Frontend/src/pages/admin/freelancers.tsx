import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { DataTable } from "@/components/admin/data-table/data-table";
import { freelancerColumns } from "@/components/admin/data-table/columns";
import { useEffect, useState } from "react";
import api from "@/api/axiosConfig";
import { useLanguage } from "@/contexts/LanguageContext";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingEffect from "@/components/ui/LoadingEffect";

interface Freelancer {
  id: number;
  name: string;
  hourlyRate: number;
  description: string;
  categoryName: string;
  userId: number;
  avatar: string;
  rating: number | null;
  skills: string[];
}

export default function FreelancersPage() {
  const { t } = useLanguage();
  const [freelancers, setFreelancers] = useState<Freelancer[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    search: "",
    category: "all",
    priceRange: "all",
  });

  useEffect(() => {
    async function fetchFreelancers() {
      setLoading(true);
      try {
        const response = await api.get("/v1/freelancers/admin");
        if (response.status === 200) {
          setFreelancers(response.data || []);
        }
      } catch (err) {
        console.error("Error fetching freelancers:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchFreelancers();
  }, []);

  const getPriceRange = (hourlyRate: number) => {
    if (hourlyRate < 50) return "low";
    if (hourlyRate < 80) return "medium";
    return "high";
  };

  const filteredFreelancers = freelancers?.filter((freelancer) => {
    const searchTerm = filters.search.toLowerCase();
    const searchMatch =
      (freelancer.name?.toLowerCase() || "").includes(searchTerm) ||
      (freelancer.description?.toLowerCase() || "").includes(searchTerm) ||
      (Array.isArray(freelancer.skills) &&
        freelancer.skills.some((skill) =>
          (skill?.toLowerCase() || "").includes(searchTerm)
        ));

    const categoryMatch =
      filters.category === "all" ||
      freelancer.categoryName === filters.category;

    const priceRangeMatch =
      filters.priceRange === "all" ||
      getPriceRange(freelancer.hourlyRate) === filters.priceRange;

    return searchMatch && categoryMatch && priceRangeMatch;
  });

  const uniqueCategories = Array.from(
    new Set(freelancers?.map((f) => f.categoryName))
  );

  return (
    <div className="space-y-4">
      <AdminPageHeader title={t("adm.title.freelancers")} lead="admin.lead.freelancers" />

      <div className="grid gap-3 sm:grid-cols-2 xl:flex xl:items-center">
        <div className="min-w-0 flex-1 sm:col-span-2">
          <Input
            placeholder={t("fl.search")}
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, search: e.target.value }))
            }
            className="xl:max-w-sm"
          />
        </div>
        <Select
          value={filters.category}
          onValueChange={(value) =>
            setFilters((prev) => ({ ...prev, category: value }))
          }
        >
          <SelectTrigger className="min-w-0 w-full xl:w-[280px]">
            <SelectValue placeholder={t("adm.filterCategory")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("fl.allFields")}</SelectItem>
            {uniqueCategories.map((category) => (
              <SelectItem key={category} value={category}>
                {category}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.priceRange}
          onValueChange={(value) =>
            setFilters((prev) => ({ ...prev, priceRange: value }))
          }
        >
          <SelectTrigger className="min-w-0 w-full xl:w-[200px]">
            <SelectValue placeholder={t("fl.filterPrice")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("fl.allPrices")}</SelectItem>
            <SelectItem value="low">{t("fl.priceLow")}</SelectItem>
            <SelectItem value="medium">{t("fl.priceMid")}</SelectItem>
            <SelectItem value="high">{t("fl.priceHigh")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <LoadingEffect />
      ) : (
        <DataTable columns={freelancerColumns} data={filteredFreelancers} onAction={""} />
      )}
    </div>
  );
}
