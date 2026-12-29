import { ColumnDef, type CellContext } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatVndExact, formatDateTime, formatDate } from "@/lib/currency";
import { tr } from "@/lib/i18n";
import { statusLabel } from "@/lib/status";

/** Dữ liệu trả về "Khóa" hoặc "Khoá" (hai cách đặt dấu khác nhau) cho tài khoản bị khóa. */
export const isLockedStatus = (status: unknown) => status === "Khóa" || status === "Khoá" || status === "BANNED";

interface PostTableRecord {
  id: string | number;
  title: string;
  categoryName?: string;
  status: string;
  clientEmail?: string;
  appliedQuantity?: number;
  cancelledQuantity?: number;
  viewedQuantity?: number;
}

interface AccountTableRecord {
  id: number;
  email: string;
  role: string;
  status: "Hoạt động" | "Khóa";
  mfaEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

interface BannerTableRecord {
  id: string | number;
  title: string;
  vendor: string;
  price: number;
  status: boolean | string;
  image: string;
  logo: string;
  startTime: string;
  endTime: string;
}

interface ReportTableRecord {
  id: string | number;
  job: { title?: string; fromPrice: number; toPrice: number; description?: string };
  reasonFreelancer?: string;
  reasonAdmin?: string;
  description?: string;
  status: string;
  createdAt: string;
  updatedAt?: string | null;
}

interface SchoolTableRecord {
  id: string | number;
  schoolName: string;
  status: string;
  onAction: (record: SchoolTableRecord) => void;
}

export const freelancerColumns = [
  {
    accessorKey: "name",
    header: () => tr("adm.col.fullName"),
    cell: ({ row }) => {
      const name = row.getValue("name");
      return (
        <div className="flex items-center gap-3">
          <Avatar className="w-10 h-10">
            <AvatarImage src={row.original.avatar || undefined} alt={name} />
            <AvatarFallback className="bg-primary/10 text-primary text-xs md:text-xs">
              {name?.slice(0, 2).toUpperCase() || "UN"}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium">{name}</span>
        </div>
      );
    },
  },
  {
    accessorKey: "email",
    header: "Gmail",
  },
  {
    accessorKey: "categoryName",
    header: () => tr("adm.col.field"),
  },
  // {
  //   accessorKey: "hourlyRate",
  //   header: "Giá theo giờ",
  //   cell: ({ row }) => row.getValue("hourlyRate") ? `${row.getValue("hourlyRate").toLocaleString()} USD` : "Chưa có",
  // },
  {
    accessorKey: "rating",
    header: () => tr("adm.col.rating"),
    cell: ({ row }) => row.getValue("rating") ? row.getValue("rating").toFixed(1) : tr("adm.none"),
  },
  // {
  //   accessorKey: "skills",
  //   header: "Kỹ năng",
  //   cell: ({ row }) => {
  //     const skills = row.getValue("skills");
  //     return Array.isArray(skills) && skills.length > 0 ? skills.join(", ") : "Chưa có";
  //   },
  // },
  {
    accessorKey: "description",
    header: () => tr("adm.col.description"),
    cell: ({ row }) => row.getValue("description") || tr("adm.noDescription"),
  },
];


export const employerColumns = [
  {
    accessorKey: "name",
    header: () => tr("adm.col.fullName"),
    accessorFn: (row) => `${row.lastName} ${row.firstName}`,
    cell: ({ row }) => {
      const fullName = `${row.original.lastName} ${row.original.firstName}`;
      return (
        <div className="flex items-center gap-3">
          <Avatar className="w-10 h-10">
            <AvatarImage src={row.original.image || undefined} alt={fullName} />
            <AvatarFallback className="bg-primary/10 text-primary text-xs md:text-xs">
              {fullName?.slice(0, 2).toUpperCase() || "UN"}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium">{fullName}</span>
        </div>
      );
    },
  },
  {
    accessorKey: "fromPrice",
    header: () => tr("adm.col.priceFrom"),
    cell: ({ row }) => row.getValue("fromPrice")
      ? <span className="whitespace-nowrap tabular-nums">{formatVndExact(row.getValue("fromPrice"))}</span>
      : tr("adm.none"),
  },
  {
    accessorKey: "toPrice",
    header: () => tr("adm.col.priceTo"),
    cell: ({ row }) => row.getValue("toPrice")
      ? <span className="whitespace-nowrap tabular-nums">{formatVndExact(row.getValue("toPrice"))}</span>
      : tr("adm.none"),
  },
  {
    accessorKey: "typePrice",
    header: () => tr("adm.col.currency"),
  },
  {
    accessorKey: "jobsCount",
    header: () => tr("adm.col.jobsPosted"),
  },
  {
    accessorKey: "appointmentsCount",
    header: () => tr("adm.col.appointments"),
  },
  {
    accessorKey: "email",
    header: "Email",
  },
  {
    accessorKey: "address",
    header: () => tr("adm.col.address"),
    accessorFn: (row) => [row.province, row.country].filter(Boolean).join(", "),
    cell: ({ row }) => [row.original.province, row.original.country].filter(Boolean).join(", ") || "–",
  },
];


// Post columnsconst 
export const postColumns: ColumnDef<PostTableRecord>[] = [
  {
    accessorKey: "id",
    header: () => tr("adm.col.id"),
  },
  {
    accessorKey: "title",
    header: () => tr("adm.col.title"),
    cell: ({ row }) => <span className="block max-w-[320px] font-medium">{row.original.title}</span>,
  },
  {
    accessorKey: "categoryName",
    header: () => tr("adm.col.category"),
  },
  {
    accessorKey: "status",
    header: () => tr("common.status"),
    cell: ({ row }) => statusLabel(row.original.status),
  },
  {
    accessorKey: "clientEmail",
    header: () => tr("adm.col.clientEmail"),
  },
  // {
  //   accessorKey: "quantity",
  //   header: "Số lượng",
  // },
  {
    accessorKey: "appliedQuantity",
    header: () => tr("adm.col.applied"),
  },
  {
    accessorKey: "cancelledQuantity",
    header: () => tr("adm.col.cancelled"),
  },
  // {
  //   accessorKey: "inProgressQuantity",
  //   header: "Đang tiến hành",
  // },
  {
    accessorKey: "viewedQuantity",
    header: () => tr("adm.col.viewed"),
  }

];
export const accountColumns = [
  {
    id: "email",
    accessorKey: "email",
    header: "Email",
  },
  {
    id: "role",
    accessorKey: "role",
    header: () => tr("adm.col.role"),
  },
  {
    id: "status",
    accessorKey: "status",
    header: () => tr("common.status"),
    cell: ({ row }: CellContext<AccountTableRecord, unknown>) => {
      const status = row.getValue("status");
      const variant: "default" | "success" | "destructive" | "warning" = "default";
      const mfaEnabled = row.original.mfaEnabled;
      let label = tr("adm.acc.unverified");
      let style = {};
      if (isLockedStatus(status)) {
        label = tr("adm.acc.locked");
        style = { backgroundColor: "hsl(var(--destructive-100))", color: "hsl(var(--destructive-700))" };
      } else if (mfaEnabled) {
        label = tr("adm.acc.verified");
        style = { backgroundColor: "hsl(var(--success-100))", color: "hsl(var(--success-700))" };
      } else {
        label = tr("adm.acc.unverified");
        style = { backgroundColor: "hsl(var(--warning-100))", color: "hsl(var(--warning-700))" };
      }

      return <Badge variant={variant} style={style}>{label}</Badge>;
    },
  },
  {
    id: "createdAt",
    accessorKey: "createdAt",
    header: () => tr("adm.col.createdAt"),
    cell: ({ row }) => formatDateTime(row.getValue("createdAt")),
  },
  {
    id: "updatedAt",
    accessorKey: "updatedAt",
    header: () => tr("adm.col.updatedAt"),
    cell: ({ row }) => formatDateTime(row.getValue("updatedAt")),
  },
];

export const bannerColumns: ColumnDef<BannerTableRecord>[] = [
  {
    accessorKey: "id",
    header: () => tr("adm.col.id"),
  },
  {
    accessorKey: "title",
    header: () => tr("adm.col.title"),
    cell: ({ row }) => <span className="block min-w-[200px] max-w-[320px] font-medium">{row.original.title}</span>,
  },
  {
    accessorKey: "vendor",
    header: () => tr("adm.col.vendor"),
  },
  {
    accessorKey: "price",
    header: () => tr("adm.col.price"),
    cell: ({ row }) => {
      return formatVndExact(row.original.price);
    },
  },
  {
    accessorKey: "status",
    header: () => tr("common.status"),
    cell: ({ row }) => {
      const status = row.getValue("status");
      return status ? tr("adm.banner.visible") : tr("adm.banner.hidden");
    },
  },
  {
    accessorKey: "image",
    header: () => tr("adm.col.image"),
    cell: ({ row }) => {
      return (
        <div className="relative h-20 w-40">
          <img
            src={row.original.image}
            alt={row.original.title}
            className="absolute inset-0 h-full w-full object-cover rounded-md"
          />
        </div>
      );
    },
  },
  {
    accessorKey: "logo",
    header: "Logo",
    cell: ({ row }) => {
      return (
        <div className="relative h-16 w-16">
          <img
            src={row.original.logo}
            alt={`${row.original.title} logo`}
            className="absolute inset-0 h-full w-full object-contain rounded-md"
          />
        </div>
      );
    },
  },
  {
    accessorKey: "startTime",
    header: () => tr("adm.col.startDate"),
    cell: ({ row }) => {
      return formatDate(row.original.startTime);
    },
  },
  {
    accessorKey: "endTime",
    header: () => tr("adm.col.endDate"),
    cell: ({ row }) => {
      return formatDate(row.original.endTime);
    },
  },
];

export const reportColumns: ColumnDef<ReportTableRecord>[] = [
  {
    accessorKey: "id",
    header: () => tr("adm.col.id"),
  },
  // {
  //   accessorKey: "fullName",
  //   header: "Người tố cáo",
  // },
  {
    accessorKey: "jobTitle",
    header: () => tr("adm.col.jobTitle"),
    cell: ({ row }) => {
      const job = row.original.job;
      return (
        <div className="space-y-1">
          <div className="font-medium">{job.title}</div>
          {/* <div className="text-sm text-muted-foreground">
            {formatCurrency(job.fromPrice)} - {formatCurrency(job.toPrice)}
          </div> */}
        </div>
      );
    },
  },
  {
    accessorKey: "reasonFreelancer",
    header: () => tr("adm.col.reportReason"),
    cell: ({ row }) => row.original.reasonFreelancer || "-",
  },
  {
    accessorKey: "reasonAdmin",
    header: () => tr("adm.col.resolution"),
    cell: ({ row }) => row.original.reasonAdmin || "-",
  },
  {
    accessorKey: "description",
    header: () => tr("adm.col.details"),
    cell: ({ row }) => row.original.description || "-",
  },
  {
    accessorKey: "status",
    header: () => tr("common.status"),
    cell: ({ row }) => {
      const status = row.original.status;
      let variant: "default" | "success" | "warning" = "default";
      let label = tr("adm.report.reported");

      switch (status) {
        case "RESOLVED":
          variant = "success";
          label = tr("adm.report.resolved");
          break;
        case "IN_PROGRESS":
          variant = "warning";
          label = tr("adm.report.inProgress");
          break;
        default:
          variant = "default";
          label = tr("adm.report.reported");
      }

      return <Badge variant={variant}>{label}</Badge>;
    },
  },
  {
    accessorKey: "createdAt",
    header: () => tr("adm.col.reportedAt"),
    cell: ({ row }) => {
      return formatDateTime(row.original.createdAt);
    },
  },
  {
    accessorKey: "updatedAt",
    header: () => tr("adm.col.resolvedAt"),
    cell: ({ row }) => {
      const updatedAt = row.original.updatedAt;
      return formatDateTime(updatedAt, "-");
    },
  },
  {
    id: "actions",
    header: () => tr("common.actions"),
    cell: ({ row, table }) => {
      return (
        <Button
          variant="ghost"
          size="icon"
          aria-label={tr("adm.report.viewHandle")}
          onClick={() => (table.options.meta as { onAction?: (item: typeof row.original) => void } | undefined)?.onAction?.(row.original)}
        >
          <Eye className="h-4 w-4" />
        </Button>
      );
    },
  },
];


export const schoolColumns: ColumnDef<SchoolTableRecord>[] = [
  {
    accessorKey: "id",
    header: "ID",
  },
  {
    accessorKey: "schoolName",
    header: () => tr("adm.col.schoolName"),
  },
  {
    accessorKey: "status",
    header: () => tr("common.status"),
    cell: ({ row }) => (
      <span className={row.original.status === "ACTIVE" ? "text-success" : "text-destructive"}>
        {row.original.status === "ACTIVE" ? tr("adm.active") : tr("adm.inactive")}
      </span>
    ),
  },
  {
    id: "actions",
    header: () => tr("common.actions"),
    cell: ({ row }) => (
      <Button variant="outline" size="sm" onClick={() => row.original.onAction(row.original)}>
        {tr("adm.edit")}
      </Button>
    ),
  },
];
