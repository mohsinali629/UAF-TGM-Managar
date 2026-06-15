import { useState } from "react";
import { useListSemesters, useGetHistoryTgms, useGetHistoryTgmDetail, getGetHistoryTgmsQueryKey, getGetHistoryTgmDetailQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { History, ArrowLeft, Users } from "lucide-react";
import { format } from "date-fns";

type Semester = { id: number; name: string; isActive: boolean; startedAt: string; endedAt: string | null };
type TgmRecord = { tgmId: number; tgmCode: string; professorName: string | null; totalSessions: number; avgRate: number; studentCount: number };
type StudentRecord = { agNumber: string; name: string; degree: string; semester: number; present: number; absent: number; leave: number; rate: number };
type TgmDetail = { tgmId: number; tgmCode: string; semesterName: string; professorName: string | null; totalSessions: number; avgRate: number; students: StudentRecord[] };

export default function HistoryPage() {
  const { data: semesters, isLoading: semLoading } = useListSemesters();
  const [selectedSemId, setSelectedSemId] = useState<string>("");
  const [selectedTgm, setSelectedTgm] = useState<TgmRecord | null>(null);

  const { data: tgms, isLoading: tgmsLoading } = useGetHistoryTgms(Number(selectedSemId) || 0, { query: { enabled: !!selectedSemId, queryKey: getGetHistoryTgmsQueryKey(Number(selectedSemId) || 0) } });
  const { data: tgmDetail, isLoading: detailLoading } = useGetHistoryTgmDetail(Number(selectedSemId) || 0, selectedTgm?.tgmId ?? 0, { query: { enabled: !!selectedSemId && !!selectedTgm, queryKey: getGetHistoryTgmDetailQueryKey(Number(selectedSemId) || 0, selectedTgm?.tgmId ?? 0) } });

  const semList = (semesters as Semester[]) ?? [];
  const tgmList = (tgms as TgmRecord[]) ?? [];
  const detail = tgmDetail as TgmDetail | undefined;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <History className="w-8 h-8 text-primary" />
          History Records
        </h1>
        <p className="text-muted-foreground mt-1">Review attendance data from past and current semesters</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div>
              <CardTitle className="text-base">Select Semester</CardTitle>
              <CardDescription>Choose a semester to view its TGM records</CardDescription>
            </div>
            <Select value={selectedSemId} onValueChange={(v) => { setSelectedSemId(v); setSelectedTgm(null); }}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Choose semester..." />
              </SelectTrigger>
              <SelectContent>
                {semLoading ? <SelectItem value="loading" disabled>Loading...</SelectItem> : semList.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.name}{s.isActive ? " (Active)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      {selectedSemId && !selectedTgm && (
        <Card>
          <CardHeader>
            <CardTitle>TGM Groups</CardTitle>
            <CardDescription>
              {semList.find(s => s.id === Number(selectedSemId))?.name} — Click a group to view student details
            </CardDescription>
          </CardHeader>
          <CardContent>
            {tgmsLoading ? (
              <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
            ) : tgmList.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">No data available for this semester</div>
            ) : (
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead>TGM Code</TableHead>
                      <TableHead>Professor</TableHead>
                      <TableHead className="text-center">Students</TableHead>
                      <TableHead className="text-center">Sessions</TableHead>
                      <TableHead className="text-center">Avg Rate</TableHead>
                      <TableHead className="text-center">Health</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tgmList.map((t) => (
                      <TableRow key={t.tgmId} className="hover:bg-muted/30 cursor-pointer" onClick={() => setSelectedTgm(t)}>
                        <TableCell className="font-semibold">{t.tgmCode}</TableCell>
                        <TableCell className="text-muted-foreground">{t.professorName ?? "—"}</TableCell>
                        <TableCell className="text-center"><Badge variant="secondary"><Users className="w-3 h-3 mr-1" />{t.studentCount}</Badge></TableCell>
                        <TableCell className="text-center">{t.totalSessions}</TableCell>
                        <TableCell className="text-center font-semibold" style={{ color: t.avgRate >= 75 ? "#22c55e" : t.avgRate >= 50 ? "#f59e0b" : "#ef4444" }}>{t.avgRate}%</TableCell>
                        <TableCell className="text-center">
                          <Badge className={t.avgRate >= 75 ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" : t.avgRate >= 50 ? "bg-amber-500/10 text-amber-700 border-amber-500/20" : "bg-rose-500/10 text-rose-700 border-rose-500/20"} variant="outline">
                            {t.avgRate >= 75 ? "Healthy" : t.avgRate >= 50 ? "At Risk" : "Critical"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {selectedTgm && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <Button size="sm" variant="ghost" onClick={() => setSelectedTgm(null)}>
                <ArrowLeft className="w-4 h-4 mr-1" />Back
              </Button>
              <div>
                <CardTitle>{selectedTgm.tgmCode} — Student Records</CardTitle>
                <CardDescription>{detail?.semesterName} · {selectedTgm.totalSessions} sessions · Prof. {selectedTgm.professorName ?? "Unassigned"}</CardDescription>
              </div>
              <Badge className="ml-auto" variant="outline">Avg: {selectedTgm.avgRate}%</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {detailLoading ? (
              <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
            ) : !detail?.students?.length ? (
              <div className="text-center py-10 text-muted-foreground">No student records available</div>
            ) : (
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead>AG Number</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Degree</TableHead>
                      <TableHead>Sem</TableHead>
                      <TableHead className="text-center text-emerald-600">Present</TableHead>
                      <TableHead className="text-center text-rose-600">Absent</TableHead>
                      <TableHead className="text-center text-amber-600">Leave</TableHead>
                      <TableHead className="text-center">Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.students.map((s) => (
                      <TableRow key={s.agNumber} className="hover:bg-muted/30">
                        <TableCell className="font-mono text-sm">{s.agNumber}</TableCell>
                        <TableCell className="font-medium">{s.name}</TableCell>
                        <TableCell className="text-sm text-muted-foreground max-w-[140px] truncate">{s.degree}</TableCell>
                        <TableCell className="text-center">{s.semester}</TableCell>
                        <TableCell className="text-center font-semibold text-emerald-600">{s.present}</TableCell>
                        <TableCell className="text-center font-semibold text-rose-600">{s.absent}</TableCell>
                        <TableCell className="text-center font-semibold text-amber-600">{s.leave}</TableCell>
                        <TableCell className="text-center">
                          <span className={`font-bold ${s.rate >= 75 ? "text-emerald-600" : s.rate >= 50 ? "text-amber-600" : "text-rose-600"}`}>{s.rate}%</span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
