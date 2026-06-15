import { useState } from "react";
import { useGetAttendanceWeekly, useGetAttendanceAnalytics, useGetTgmAttendanceAnalytics, getGetTgmAttendanceAnalyticsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from "recharts";
import { TrendingUp, BarChart3, PieChart as PieIcon, Activity } from "lucide-react";

const COLORS = ["#22c55e", "#ef4444", "#f59e0b"];

function StatCard({ title, value, sub, color = "text-foreground" }: { title: string; value: string; sub?: string; color?: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-sm font-medium text-muted-foreground">{title}</div>
        <div className={`text-3xl font-bold mt-1 ${color}`}>{value}</div>
        {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
      </CardContent>
    </Card>
  );
}

export default function Analytics() {
  const { data: weekly, isLoading: weeklyLoading } = useGetAttendanceWeekly();
  const { data: analyticsRaw, isLoading: analyticsLoading } = useGetAttendanceAnalytics();
  const [selectedTgmId, setSelectedTgmId] = useState<string>("");
  const { data: tgmData, isLoading: tgmLoading } = useGetTgmAttendanceAnalytics(
    Number(selectedTgmId) || 0,
    { query: { enabled: !!selectedTgmId, queryKey: getGetTgmAttendanceAnalyticsQueryKey(Number(selectedTgmId) || 0) } }
  );

  const weeklyData = (weekly as any[]) ?? [];
  const analytics = analyticsRaw as any;
  const tgm = tgmData as any;

  // /api/admin/attendance/analytics returns: { highest, lowest, totalSessions, overallRate, tgms[] }
  const tgmList: any[] = analytics?.tgms ?? [];
  const overallRate: number = analytics?.overallRate ?? 0;
  const totalSessions: number = analytics?.totalSessions ?? 0;
  const healthyCount = tgmList.filter(t => t.attendanceRate >= 75).length;

  // Build pie data from weekly totals
  const totalPresent = weeklyData.reduce((sum: number, w: any) => sum + (w.present ?? 0), 0);
  const totalAbsent = weeklyData.reduce((sum: number, w: any) => sum + (w.absent ?? 0), 0);
  const totalLeave = weeklyData.reduce((sum: number, w: any) => sum + (w.leave ?? 0), 0);
  const overallPie = [
    { name: "Present", value: totalPresent },
    { name: "Absent", value: totalAbsent },
    { name: "Leave", value: totalLeave },
  ];

  // Per-tgm analytics: the per-TGM endpoint returns { tgmId, tgmCode, avgRate, totalSessions, weeklyData, studentData }
  const tgmStudents: any[] = tgm?.studentData ?? [];
  const tgmWeekly: any[] = tgm?.weeklyData ?? [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <BarChart3 className="w-8 h-8 text-primary" />
          Attendance Analytics
        </h1>
        <p className="text-muted-foreground mt-1">Comprehensive attendance trends and insights</p>
      </div>

      {/* Summary Stats */}
      {analyticsLoading ? (
        <div className="grid gap-4 md:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-4">
          <StatCard title="Overall Rate" value={`${overallRate}%`} sub="All time" color={overallRate >= 75 ? "text-emerald-600" : "text-rose-600"} />
          <StatCard title="Total Sessions" value={String(totalSessions)} sub="Conducted" />
          <StatCard title="Active TGMs" value={String(tgmList.length)} sub={`${healthyCount} healthy (≥75%)`} />
          <StatCard title="Highest Rate" value={analytics?.highest ? `${analytics.highest.attendanceRate}%` : "—"} sub={analytics?.highest?.tgmCode ?? ""} color="text-emerald-600" />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Weekly Trend */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><TrendingUp className="w-5 h-5 text-muted-foreground" />Weekly Attendance Trend</CardTitle>
            <CardDescription>Attendance rate per week across all TGMs</CardDescription>
          </CardHeader>
          <CardContent>
            {weeklyLoading ? <Skeleton className="h-56 w-full" /> : weeklyData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-muted-foreground">No session data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={weeklyData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v: any) => [`${v}%`, "Rate"]} />
                  <Line type="monotone" dataKey="rate" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><PieIcon className="w-5 h-5 text-muted-foreground" />Overall Distribution</CardTitle>
            <CardDescription>Present / Absent / Leave breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            {weeklyLoading ? <Skeleton className="h-56 w-full" /> : overallPie.every(p => p.value === 0) ? (
              <div className="h-56 flex items-center justify-center text-muted-foreground">No data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={overallPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                    {overallPie.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend iconSize={10} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Per-Week Bar */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Activity className="w-5 h-5 text-muted-foreground" />Weekly Breakdown</CardTitle>
          <CardDescription>Present, absent, and leave counts by week</CardDescription>
        </CardHeader>
        <CardContent>
          {weeklyLoading ? <Skeleton className="h-64 w-full" /> : weeklyData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-muted-foreground">No session data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="present" name="Present" fill="#22c55e" radius={[3, 3, 0, 0]} />
                <Bar dataKey="absent" name="Absent" fill="#ef4444" radius={[3, 3, 0, 0]} />
                <Bar dataKey="leave" name="Leave" fill="#f59e0b" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* TGM-level breakdown table */}
      {tgmList.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>TGM Breakdown</CardTitle>
                <CardDescription>Select a TGM to drill into per-student stats</CardDescription>
              </div>
              <Select value={selectedTgmId} onValueChange={setSelectedTgmId}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select TGM" />
                </SelectTrigger>
                <SelectContent>
                  {tgmList.map((t: any) => (
                    <SelectItem key={t.tgmId} value={String(t.tgmId)}>{t.tgmCode}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-3 font-medium">TGM</th>
                    <th className="text-left p-3 font-medium">Professor</th>
                    <th className="text-center p-3 font-medium">Sessions</th>
                    <th className="text-center p-3 font-medium">Rate</th>
                    <th className="text-center p-3 font-medium">Health</th>
                  </tr>
                </thead>
                <tbody>
                  {tgmList.map((t: any) => (
                    <tr key={t.tgmId} className="border-t hover:bg-muted/30 cursor-pointer" onClick={() => setSelectedTgmId(String(t.tgmId))}>
                      <td className="p-3 font-medium">{t.tgmCode}</td>
                      <td className="p-3 text-muted-foreground text-sm">{t.professorName ?? "—"}</td>
                      <td className="p-3 text-center">{t.totalSessions}</td>
                      <td className="p-3 text-center font-semibold" style={{ color: t.attendanceRate >= 75 ? "#22c55e" : t.attendanceRate >= 50 ? "#f59e0b" : "#ef4444" }}>{t.attendanceRate}%</td>
                      <td className="p-3 text-center">
                        <Badge className={t.attendanceRate >= 75 ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" : t.attendanceRate >= 50 ? "bg-amber-500/10 text-amber-700 border-amber-500/20" : "bg-rose-500/10 text-rose-700 border-rose-500/20"} variant="outline">
                          {t.attendanceRate >= 75 ? "Healthy" : t.attendanceRate >= 50 ? "At Risk" : "Critical"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Per-TGM drill-down */}
            {selectedTgmId && (
              <div className="mt-6 space-y-4">
                <div className="text-sm font-semibold text-muted-foreground">
                  {tgm ? `${tgm.tgmCode} — ${tgm.totalSessions} sessions · Avg ${tgm.avgRate}%` : "Loading..."}
                </div>

                {tgmWeekly.length > 0 && (
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={tgmWeekly}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="present" name="Present" fill="#22c55e" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="absent" name="Absent" fill="#ef4444" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="leave" name="Leave" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}

                {tgmLoading ? <Skeleton className="h-48 w-full" /> : !tgmStudents?.length ? (
                  <div className="text-center py-6 text-muted-foreground">No student data yet</div>
                ) : (
                  <div className="rounded-md border overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-3 font-medium">Student</th>
                          <th className="text-center p-3 font-medium text-emerald-600">Present</th>
                          <th className="text-center p-3 font-medium text-rose-600">Absent</th>
                          <th className="text-center p-3 font-medium text-amber-600">Leave</th>
                          <th className="text-center p-3 font-medium">Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tgmStudents.map((s: any) => (
                          <tr key={s.studentId} className="border-t hover:bg-muted/30">
                            <td className="p-3">
                              <div className="font-medium">{s.name}</div>
                              <div className="text-xs text-muted-foreground">{s.agNumber}</div>
                            </td>
                            <td className="p-3 text-center text-emerald-600 font-medium">{s.present}</td>
                            <td className="p-3 text-center text-rose-600 font-medium">{s.absent}</td>
                            <td className="p-3 text-center text-amber-600 font-medium">{s.leave}</td>
                            <td className="p-3 text-center font-semibold">{s.rate}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
