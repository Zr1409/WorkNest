import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import api from "@/api/axiosConfig";

import { formatVndExact } from "@/lib/currency";
interface RevenueDTOResponse {
  time: number;
  revenue: number;
}

export function UserStats() {
  const { t } = useLanguage();
  const [monthlyData, setMonthlyData] = useState<RevenueDTOResponse[]>([]);
  const [quarterlyData, setQuarterlyData] = useState<RevenueDTOResponse[]>([]);
  const [yearlyData, setYearlyData] = useState<RevenueDTOResponse[]>([]);

  const currentYear = new Date().getFullYear();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [monthlyRes, quarterlyRes, yearlyRes] = await Promise.all([
          api.get(`/v1/revenues/month/${currentYear}`),
          api.get(`/v1/revenues/quarter/${currentYear}`),
          api.get(`/v1/revenues/year`),
        ]);

        setMonthlyData(monthlyRes.data);
        setQuarterlyData(quarterlyRes.data);
        setYearlyData(yearlyRes.data);

      } catch (error) {
        console.error("Error fetching revenue data:", error);
      }
    };

    fetchData();
  }, [currentYear]);

  const formatCurrency = (value: number) => formatVndExact(value);

    const formatYAxis = (value: number): string => {
      if (value >= 1000000000) {
        return `${(value / 1000000000).toFixed(1)}B`;
      }
      if (value >= 1000000) {
        return `${(value / 1000000).toFixed(1)}M`;
      }
      if (value >= 1000) {
        return `${(value / 1000).toFixed(1)}K`;
      }
      return String(value);
    };

    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.chart.byMonth').replace('{year}', String(currentYear))}</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" tickFormatter={(value) => `T${value}`} />
                <YAxis tickFormatter={formatYAxis} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  labelFormatter={(label) => t('admin.chart.month').replace('{n}', String(label))}
                />
                <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2.25} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.chart.byQuarter').replace('{year}', String(currentYear))}</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={quarterlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" tickFormatter={(value) => `Q${value}`} />
                <YAxis tickFormatter={formatYAxis} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  labelFormatter={(label) => t('admin.chart.quarter').replace('{n}', String(label))}
                />
                <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2.25} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.chart.byYear')}</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={yearlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" tickFormatter={(value) => `${value}`} />
                <YAxis tickFormatter={formatYAxis} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  labelFormatter={(label) => t('admin.chart.year').replace('{n}', String(label))}
                />
                <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2.25} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    );
  }
