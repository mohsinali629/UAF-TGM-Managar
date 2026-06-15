import { useState } from "react";
import { useGetAttendanceOverview, useAdminListTgmSessions, getAdminListTgmSessionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Camera, MapPin, ChevronRight, Activity, Search } from "lucide-react";

export default function Attendance() {
  const { data: overview, isLoading } = useGetAttendanceOverview();
  const [selectedTgmId, setSelectedTgmId] = useState<number | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'green': return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20';
      case 'yellow': return 'bg-amber-500/10 text-amber-600 border-amber-500/20';
      case 'orange': return 'bg-orange-500/10 text-orange-600 border-orange-500/20';
      case 'red': return 'bg-rose-500/10 text-rose-600 border-rose-500/20';
      default: return 'bg-gray-500/10 text-gray-600 border-gray-500/20';
    }
  };

  const filtered = (overview ?? []).filter(item => {
    const matchSearch = !search || 
      item.tgmCode.toLowerCase().includes(search.toLowerCase()) ||
      (item.professorName ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (item.venue ?? "").toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || item.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const summaryByStatus = {
    green: (overview ?? []).filter(i => i.status === "green").length,
    yellow: (overview ?? []).filter(i => i.status === "yellow").length,
    orange: (overview ?? []).filter(i => i.status === "orange").length,
    red: (overview ?? []).filter(i => i.status === "red").length,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Activity className="w-8 h-8 text-primary" />
          Attendance Pulse
        </h1>
        <p className="text-muted-foreground mt-1">Real-time health monitoring of all TGM groups</p>
      </div>

      {/* Status summary pills */}
      {!isLoading && (
        <div className="flex flex-wrap gap-3">
          {[
            { key: "green", label: "Healthy ≥75%", cls: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" },
            { key: "yellow", label: "At Risk 51-74%", cls: "bg-amber-500/10 text-amber-700 border-amber-500/20" },
            { key: "orange", label: "Warning 40-50%", cls: "bg-orange-500/10 text-orange-700 border-orange-500/20" },
            { key: "red", label: "Critical <40%", cls: "bg-rose-500/10 text-rose-700 border-rose-500/20" },
          ].map(({ key, label, cls }) => (
            <button
              key={key}
              onClick={() => setStatusFilter(prev => prev === key ? "all" : key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-medium transition-all ${cls} ${statusFilter === key ? "ring-2 ring-offset-1 ring-current" : "opacity-70 hover:opacity-100"}`}
            >
              <span className={`w-2 h-2 rounded-full ${key === "green" ? "bg-emerald-500" : key === "yellow" ? "bg-amber-500" : key === "orange" ? "bg-orange-500" : "bg-rose-500"}`} />
              {summaryByStatus[key as keyof typeof summaryByStatus]} {label}
            </button>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <CardTitle>Group Overview</CardTitle>
              <CardDescription>Click any group to view its session history</CardDescription>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-none sm:w-52">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search TGM, professor..."
                  className="pl-8"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="green">Healthy</SelectItem>
                  <SelectItem value="yellow">At Risk</SelectItem>
                  <SelectItem value="orange">Warning</SelectItem>
                  <SelectItem value="red">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Health</TableHead>
                    <TableHead>TGM Code</TableHead>
                    <TableHead>Professor</TableHead>
                    <TableHead>Venue</TableHead>
                    <TableHead className="text-center">Total Sessions</TableHead>
                    <TableHead className="text-right">Attendance Rate</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => (
                    <TableRow 
                      key={item.tgmId} 
                      className="cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => setSelectedTgmId(item.tgmId)}
                    >
                      <TableCell>
                        <div className={`w-3 h-3 rounded-full ${
                          item.status === 'green' ? 'bg-emerald-500' :
                          item.status === 'yellow' ? 'bg-amber-500' :
                          item.status === 'orange' ? 'bg-orange-500' : 'bg-rose-500'
                        }`} />
                      </TableCell>
                      <TableCell className="font-bold">{item.tgmCode}</TableCell>
                      <TableCell>{item.professorName || 'Unassigned'}</TableCell>
                      <TableCell>{item.venue}</TableCell>
                      <TableCell className="text-center">{item.totalSessions}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="outline" className={getStatusColor(item.status)}>
                          {item.attendanceRate}%
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        {search || statusFilter !== "all" ? "No groups match your filters." : "No attendance data available."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <SessionListDialog 
        tgmId={selectedTgmId} 
        onClose={() => setSelectedTgmId(null)} 
        onViewPhoto={setPhotoUrl}
      />

      <Dialog open={!!photoUrl} onOpenChange={() => setPhotoUrl(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Session Evidence Photo</DialogTitle>
          </DialogHeader>
          {photoUrl && (
            <div className="rounded-lg overflow-hidden flex items-center justify-center bg-black/5">
              <img src={photoUrl} alt="Session Evidence" className="max-w-full max-h-[70vh] object-contain" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SessionListDialog({ 
  tgmId, 
  onClose, 
  onViewPhoto 
}: { 
  tgmId: number | null; 
  onClose: () => void;
  onViewPhoto: (url: string) => void;
}) {
  const { data: sessions, isLoading } = useAdminListTgmSessions(tgmId ?? 0, { query: { enabled: !!tgmId, queryKey: getAdminListTgmSessionsQueryKey(tgmId ?? 0) } });

  return (
    <Dialog open={!!tgmId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Session History</DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-auto mt-4">
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead className="text-right">P/A/L</TableHead>
                  <TableHead className="text-right">Evidence</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(sessions as any[])?.map((session: any) => (
                  <TableRow key={session.id}>
                    <TableCell>{format(new Date(session.sessionDate), "MMM d, yyyy")}</TableCell>
                    <TableCell>
                      <Badge variant={session.status === 'submitted' ? 'default' : 'secondary'}>
                        {session.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {session.location ? (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {session.location}
                        </span>
                      ) : '—'}
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      <span className="text-emerald-600">{session.presentCount ?? 0}</span>
                      {" / "}
                      <span className="text-rose-600">{session.absentCount ?? 0}</span>
                      {" / "}
                      <span className="text-amber-600">{session.leaveCount ?? 0}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      {session.photoUrl ? (
                        <button
                          onClick={() => onViewPhoto(session.photoUrl!)}
                          className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          View
                        </button>
                      ) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
                {(!sessions || (sessions as any[]).length === 0) && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No sessions recorded yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
