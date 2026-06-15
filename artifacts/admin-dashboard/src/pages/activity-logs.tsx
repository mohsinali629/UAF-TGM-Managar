import { useState } from "react";
import { useListAdminLogs, useClearAdminLogs } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ClipboardList, Search, Trash2, AlertTriangle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

type Log = {
  id: number;
  adminId: number;
  adminName: string;
  action: string;
  entityType: string;
  entityId: number | null;
  entityLabel: string | null;
  metadata: any;
  createdAt: string;
};

const ENTITY_COLORS: Record<string, string> = {
  professor: "bg-blue-500/10 text-blue-700 border-blue-500/20",
  tgm: "bg-purple-500/10 text-purple-700 border-purple-500/20",
  student: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
  semester: "bg-orange-500/10 text-orange-700 border-orange-500/20",
  notification: "bg-cyan-500/10 text-cyan-700 border-cyan-500/20",
  admin: "bg-red-500/10 text-red-700 border-red-500/20",
  password: "bg-yellow-500/10 text-yellow-700 border-yellow-500/20",
  logs: "bg-gray-500/10 text-gray-700 border-gray-500/20",
  system: "bg-slate-500/10 text-slate-700 border-slate-500/20",
};

export default function ActivityLogs() {
  const { data: logs, isLoading } = useListAdminLogs();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showClear, setShowClear] = useState(false);

  const clearMut = useClearAdminLogs();

  const filtered = (logs as Log[] | undefined)?.filter((l) => {
    const q = search.toLowerCase();
    return l.action.toLowerCase().includes(q) || l.adminName.toLowerCase().includes(q) || (l.entityLabel ?? "").toLowerCase().includes(q);
  }) ?? [];

  async function handleClear() {
    try {
      await clearMut.mutateAsync();
      queryClient.invalidateQueries({ queryKey: ["/api/admin/logs"] });
      setShowClear(false);
      toast({ title: "Activity logs cleared" });
    } catch (e: any) {
      toast({ title: "Error", description: (e as any).response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ClipboardList className="w-8 h-8 text-primary" />
            Activity Logs
          </h1>
          <p className="text-muted-foreground mt-1">Track all admin actions performed in the system</p>
        </div>
        <Button variant="destructive" size="sm" onClick={() => setShowClear(true)}>
          <Trash2 className="w-4 h-4 mr-2" />Clear Logs
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search logs..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Badge variant="secondary">{filtered.length} entries</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Admin</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Entity</TableHead>
                    <TableHead>Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">No activity logs found</TableCell></TableRow>
                  ) : filtered.map((log) => (
                    <TableRow key={log.id} className="hover:bg-muted/30">
                      <TableCell className="font-medium text-sm">{log.adminName}</TableCell>
                      <TableCell className="text-sm max-w-xs">{log.action}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={ENTITY_COLORS[log.entityType] ?? ""}>
                          {log.entityType}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{log.entityLabel ?? (log.entityId ? `#${log.entityId}` : "—")}</TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{format(new Date(log.createdAt), "dd MMM yyyy HH:mm")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showClear} onOpenChange={setShowClear}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2 text-destructive"><AlertTriangle className="w-5 h-5" />Clear All Logs</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This will permanently delete all activity log entries. This action cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowClear(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleClear} disabled={clearMut.isPending}>
              {clearMut.isPending ? "Clearing..." : "Clear All Logs"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
