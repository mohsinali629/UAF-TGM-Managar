import { useGetAdminDashboardSummary, useGetAttendanceOverview } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { UsersRound, GraduationCap, CalendarDays, BarChart3, Clock, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from "recharts";

const STATUS_COLORS: Record<string, string> = {
  green: "#22c55e",
  yellow: "#eab308",
  orange: "#f97316",
  red: "#ef4444",
};

const STATUS_LABELS: Record<string, string> = {
  green: "Healthy (≥75%)",
  yellow: "At Risk (51-74%)",
  orange: "Warning (40-50%)",
  red: "Critical (<40%)",
};

export default function Dashboard() {
  const { data: summary, isLoading } = useGetAdminDashboardSummary();
  const { data: overview, isLoading: overviewLoading } = useGetAttendanceOverview();

  const overviewArr = (overview as any[]) ?? [];

  // Pie: health distribution
  const statusCounts = ["green", "yellow", "orange", "red"].map(k => ({
    name: STATUS_LABELS[k],
    value: overviewArr.filter((t: any) => t.status === k).length,
    color: STATUS_COLORS[k],
  })).filter(d => d.value > 0);

  // Bar: top 6 TGMs by attendance rate
  const topTgms = [...overviewArr]
    .sort((a: any, b: any) => b.attendanceRate - a.attendanceRate)
    .slice(0, 6)
    .map((t: any) => ({ name: t.tgmCode, rate: t.attendanceRate }));

  // At-risk TGMs (red/orange)
  const atRisk = overviewArr.filter((t: any) => t.status === "red" || t.status === "orange");

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Command Center</h1>
        <p className="text-muted-foreground mt-2">Overview of TGM operations and institutional attendance.</p>
      </div>

      {/* Stat cards */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <StatCard title="Total TGMs" value={summary?.totalTgms || 0} icon={UsersRound} />
          <StatCard title="Professors" value={summary?.totalProfessors || 0} icon={GraduationCap} />
          <StatCard title="Students" value={summary?.totalStudents || 0} icon={UsersRound} />
          <StatCard title="Sessions Conducted" value={summary?.totalSessions || 0} icon={CalendarDays} />
          <StatCard 
            title="Avg Attendance" 
            value={`${Math.round(summary?.avgAttendanceRate || 0)}%`} 
            icon={BarChart3} 
            trend={summary?.avgAttendanceRate && summary.avgAttendanceRate > 75 ? "up" : "down"} 
          />
        </div>
      )}

      {/* Charts row */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Pie chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Health Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {overviewLoading ? <Skeleton className="h-56 w-full" /> : statusCounts.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-muted-foreground text-sm">No data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={statusCounts} cx="50%" cy="50%" innerRadius={52} outerRadius={80} paddingAngle={3} dataKey="value">
                    {statusCounts.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: any, name: any) => [value + " groups", name]} />
                  <Legend iconSize={10} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Bar: top TGMs */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Top TGMs by Attendance Rate</CardTitle>
          </CardHeader>
          <CardContent>
            {overviewLoading ? <Skeleton className="h-56 w-full" /> : topTgms.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-muted-foreground text-sm">No session data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={topTgms} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis type="number" domain={[0, 100]} tickFormatter={v => `${v}%`} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={65} />
                  <Tooltip formatter={(v: any) => [`${v}%`, "Rate"]} />
                  <Bar dataKey="rate" fill="#3b82f6" radius={[0, 4, 4, 0]}>
                    {topTgms.map((entry, index) => (
                      <Cell key={index} fill={entry.rate >= 75 ? "#22c55e" : entry.rate >= 50 ? "#f59e0b" : "#ef4444"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Recent Sessions */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="w-5 h-5 text-muted-foreground" />
              Recent Sessions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !summary?.recentSessions?.length ? (
              <div className="text-center py-8 text-muted-foreground">No recent sessions found</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>TGM Code</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Present</TableHead>
                    <TableHead className="text-right">Absent</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.recentSessions.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell className="font-medium">{session.tgmCode}</TableCell>
                      <TableCell>{format(new Date(session.sessionDate), "MMM d, yyyy")}</TableCell>
                      <TableCell>
                        <Badge variant={session.status === 'submitted' ? 'default' : 'secondary'}>
                          {session.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{session.presentCount || 0}</TableCell>
                      <TableCell className="text-right">{session.absentCount || 0}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* At-risk TGMs */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              Groups Needing Attention
            </CardTitle>
          </CardHeader>
          <CardContent>
            {overviewLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            ) : atRisk.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-emerald-600 text-2xl mb-1">✓</div>
                <div className="text-sm text-muted-foreground">All groups are performing well!</div>
              </div>
            ) : (
              <div className="space-y-2">
                {atRisk.map((t: any) => (
                  <div key={t.tgmId} className="flex items-center justify-between rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2.5">
                    <div>
                      <div className="font-semibold text-sm">{t.tgmCode}</div>
                      <div className="text-xs text-muted-foreground">{t.professorName ?? "Unassigned"}</div>
                    </div>
                    <Badge variant="outline" className={t.status === "red" ? "bg-rose-500/10 text-rose-700 border-rose-500/20" : "bg-orange-500/10 text-orange-700 border-orange-500/20"}>
                      {t.attendanceRate}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, trend }: { title: string, value: string | number, icon: any, trend?: "up" | "down" }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {trend && (
          <p className={`text-xs mt-1 ${trend === 'up' ? 'text-emerald-500' : 'text-rose-500'}`}>
            {trend === 'up' ? '↑ Healthy' : '↓ Needs Attention'}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
