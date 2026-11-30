"use client";

import { Download } from "lucide-react";
import { formatGbp } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { PhaseFiveJobs, type AdminJobRow } from "@/components/admin/phase-five-jobs";
import { PhaseFiveManagement } from "@/components/admin/phase-five-management";
import { PhaseFourControls, type AdminProofRecord } from "@/components/admin/phase-four-controls";

interface AdminDashboardProps {
  profileEmail: string;
  jobs: AdminJobRow[];
  proofs: AdminProofRecord[];
  accounts: { id: string; name: string; email: string; role: string }[];
  products: { id: string; name: string; active: boolean }[];
  templates: { id: string; name: string; active: boolean }[];
  metrics: {
    orders: number;
    openJobs: number;
    paidRevenue: number;
    proofsToReview: number;
  };
  reports: {
    monthlyRevenue: { month: string; revenue: number }[];
    pipeline: { stage: string; orders: number }[];
    throughput: { division: string; jobs: number }[];
  };
}

const revenueConfig = {
  revenue: {
    label: "Paid revenue",
    colors: { light: ["var(--primary)"], dark: ["var(--primary)"] },
  },
} satisfies ChartConfig;

const pipelineConfig = {
  orders: {
    label: "Orders",
    colors: { light: ["var(--primary)"], dark: ["var(--primary)"] },
  },
} satisfies ChartConfig;

const throughputConfig = {
  jobs: {
    label: "Completed items",
    colors: { light: ["var(--workshop)"], dark: ["var(--workshop)"] },
  },
} satisfies ChartConfig;

export function AdminDashboard({
  profileEmail,
  jobs,
  proofs,
  accounts,
  products,
  templates,
  metrics,
  reports,
}: AdminDashboardProps) {
  const hasRevenue = reports.monthlyRevenue.some((item) => item.revenue > 0);
  const hasPipeline = reports.pipeline.some((item) => item.orders > 0);
  const hasThroughput = reports.throughput.some((item) => item.jobs > 0);

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-5 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Production dashboard</h1>
          <p className="mt-2 text-base text-muted-foreground">
            Orders, artwork and production in one place.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">Signed in as {profileEmail}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <a href="/api/admin/reports/xero?format=csv">
              <Download className="mr-1.5 size-4" />
              Export CSV
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href="/api/admin/reports/xero?format=json">
              <Download className="mr-1.5 size-4" />
              Export JSON
            </a>
          </Button>
        </div>
      </header>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList variant="line">
          <TabsTrigger value="overview" className="focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-none focus-visible:after:opacity-100">Overview</TabsTrigger>
          <TabsTrigger value="jobs" className="focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-none focus-visible:after:opacity-100">Jobs</TabsTrigger>
          <TabsTrigger value="proofs" className="focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-none focus-visible:after:opacity-100">Proofs &amp; print</TabsTrigger>
          <TabsTrigger value="management" className="focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-none focus-visible:after:opacity-100">People &amp; catalogue</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-7 pt-5">
          <section
            aria-label="Key production figures"
            className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-border py-5 sm:grid-cols-4"
          >
            <Metric label="Orders" value={metrics.orders.toLocaleString("en-GB")} />
            <Metric label="Open jobs" value={metrics.openJobs.toLocaleString("en-GB")} />
            <Metric label="Paid revenue" value={formatGbp(metrics.paidRevenue)} />
            <Metric label="Proofs to review" value={metrics.proofsToReview.toLocaleString("en-GB")} />
          </section>

          <section aria-label="Reports" className="grid gap-4 xl:grid-cols-12">
            <ChartPanel className="xl:col-span-7" title="Paid revenue" description="Paid GBP order value, grouped by order month.">
              {hasRevenue ? (
                <div className="h-[280px] w-full">
                  <EvilAreaChart
                    data={reports.monthlyRevenue}
                    config={revenueConfig}
                    className="h-full w-full aspect-auto"
                    curveType="monotone"
                    animationType="none"
                    chartProps={{ margin: { top: 8, right: 12, bottom: 0, left: 8 } }}
                  >
                    <EvilAreaChart.Grid />
                    <EvilAreaChart.XAxis dataKey="month" />
                    <EvilAreaChart.YAxis
                      width={64}
                      tickFormatter={(value) => formatAxisGbp(Number(value))}
                    />
                    <EvilAreaChart.Tooltip
                      formatter={(value) => formatGbp(Number(value ?? 0))}
                    />
                    <EvilAreaChart.Area dataKey="revenue" variant="gradient" strokeVariant="solid" />
                  </EvilAreaChart>
                </div>
              ) : (
                <ChartEmpty>Paid GBP orders from the past 12 months will appear here.</ChartEmpty>
              )}
            </ChartPanel>

            <ChartPanel className="xl:col-span-5" title="Order pipeline" description="Current jobs at each production stage.">
              {hasPipeline ? (
                <div className="h-[280px] w-full">
                  <EvilBarChart
                    data={reports.pipeline}
                    config={pipelineConfig}
                    layout="horizontal"
                    className="h-full w-full aspect-auto"
                    animationType="none"
                    chartProps={{ margin: { top: 8, right: 16, bottom: 0, left: 0 } }}
                  >
                    <EvilBarChart.Grid />
                    <EvilBarChart.XAxis type="number" allowDecimals={false} />
                    <EvilBarChart.YAxis dataKey="stage" width={98} />
                    <EvilBarChart.Tooltip />
                    <EvilBarChart.Bar dataKey="orders" variant="default" />
                  </EvilBarChart>
                </div>
              ) : (
                <ChartEmpty>New jobs will appear here as orders come in.</ChartEmpty>
              )}
            </ChartPanel>

            <ChartPanel
              className="xl:col-span-12"
              title="Product-family throughput"
              description="Completed order items by product family."
            >
              {hasThroughput ? (
                <div className="h-[310px] w-full">
                  <EvilBarChart
                    data={reports.throughput}
                    config={throughputConfig}
                    layout="horizontal"
                    className="h-full w-full aspect-auto"
                    animationType="none"
                    chartProps={{ margin: { top: 8, right: 20, bottom: 0, left: 0 } }}
                  >
                    <EvilBarChart.Grid />
                    <EvilBarChart.XAxis type="number" allowDecimals={false} />
                    <EvilBarChart.YAxis dataKey="division" width={160} />
                    <EvilBarChart.Tooltip />
                    <EvilBarChart.Bar dataKey="jobs" variant="default" />
                  </EvilBarChart>
                </div>
              ) : (
                <ChartEmpty>Completed order items will appear here.</ChartEmpty>
              )}
            </ChartPanel>
          </section>
        </TabsContent>

        <TabsContent value="jobs" className="space-y-5 pt-5">
          <SectionHeading
            title="Production jobs"
            description="Search and filter orders, update their stage, and download approved production files."
          />
          <PhaseFiveJobs orders={jobs} />
        </TabsContent>

        <TabsContent value="proofs" className="space-y-5 pt-5">
          <SectionHeading
            title="Proofs and print files"
            description="Issue revised proofs and create production files after approval."
          />
          <PhaseFourControls proofs={proofs} />
        </TabsContent>

        <TabsContent value="management" className="space-y-5 pt-5">
          <SectionHeading
            title="People and catalogue"
            description="Manage customer access, products and design templates."
          />
          <PhaseFiveManagement accounts={accounts} products={products} templates={templates} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 truncate text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
    </div>
  );
}

function ChartPanel({
  className,
  title,
  description,
  children,
}: {
  className?: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={`rounded-md border-border shadow-none ring-0 ${className ?? ""}`}>
      <CardHeader className="gap-1 px-5 pb-3 pt-5">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="px-5 pb-5">{children}</CardContent>
    </Card>
  );
}

function ChartEmpty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[280px] items-center border-t border-border text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="border-b border-border pb-4">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function formatAxisGbp(value: number) {
  if (value >= 1000) return `£${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  return `£${Math.round(value)}`;
}
