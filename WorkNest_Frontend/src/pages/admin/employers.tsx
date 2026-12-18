import { Building2 as HeaderIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { DataTable } from "@/components/admin/data-table/data-table";
import { employerColumns } from "@/components/admin/data-table/columns";
import { useEffect, useState } from "react";
import api from "@/api/axiosConfig";
import { useLanguage } from "@/contexts/LanguageContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface EmployerRecord {
  id: number;
  firstName: string;
  lastName: string;
  name?: string;
  image?: string;
  email?: string;
  fromPrice?: number;
  toPrice?: number;
  typePrice?: string;
  jobsCount?: number;
  appointmentsCount?: number;
  province?: string;
  country?: string;
  company?: string;
  phone?: string;
  address?: string;
  website?: string;
  status?: string;
  description?: string;
  industry?: string;
  location?: string;
}

export default function EmployersPage() {
  const { t } = useLanguage();
  const [clients, setClients] = useState<EmployerRecord[]>([]);
  const [filteredClients, setFilteredClients] = useState<EmployerRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    async function fetchFreelancers() {
      const response = await api.get("/v1/clients");
      if (response.status === 200) {
        setClients(response.data);
        setFilteredClients(response.data);
      }
    }

    fetchFreelancers();
  }, []);

  useEffect(() => {
    const filtered = clients.filter((client) => {
      const search = searchTerm.toLowerCase();

      return (
        (client.name?.toLowerCase().includes(search) ?? false) ||
        (client.email?.toLowerCase().includes(search) ?? false) ||
        (client.company?.toLowerCase().includes(search) ?? false) ||
        (client.phone?.toLowerCase().includes(search) ?? false) ||
        (client.address?.toLowerCase().includes(search) ?? false) ||
        (client.website?.toLowerCase().includes(search) ?? false) ||
        (client.status?.toLowerCase().includes(search) ?? false) ||
        (client.id?.toString().includes(search) ?? false) ||
        (client.description?.toLowerCase().includes(search) ?? false) ||
        (client.industry?.toLowerCase().includes(search) ?? false) ||
        (client.location?.toLowerCase().includes(search) ?? false)
      );
    });
    setFilteredClients(filtered);
  }, [searchTerm, clients]);

  const resetFilter = () => {
    setSearchTerm("");
    setFilteredClients(clients);
  };

  return (
    <div className="space-y-4">
      <AdminPageHeader title={t("adm.title.employers")} lead="admin.lead.employers" icon={HeaderIcon} />
      <div className="flex items-center space-x-2">
        <Input
          placeholder={t("emp.search")}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm"
        />
        <Button
          className="border-primary-300"
          variant="outline"
          onClick={resetFilter}
          disabled={!searchTerm}
        >
          {t("common.clearFilter")}
        </Button>
      </div>
      <DataTable columns={employerColumns} data={filteredClients} />
    </div>
  );
}
