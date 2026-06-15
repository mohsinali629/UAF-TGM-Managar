import { useState } from "react";
import { useListAdminNotifications, useSendAdminNotification, useDeleteAdminNotification } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Bell, Plus, Trash2, AlertTriangle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

type Notification = {
  id: number;
  title: string;
  message: string;
  type: string;
  target: string;
  createdAt: string;
};

export default function Notifications() {
  const { data: notifications, isLoading } = useListAdminNotifications();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [deleteItem, setDeleteItem] = useState<Notification | null>(null);
  const [form, setForm] = useState({ title: "", message: "", type: "general" as const, target: "all" as const });

  const sendMut = useSendAdminNotification();
  const deleteMut = useDeleteAdminNotification();

  async function handleSend() {
    if (!form.title.trim() || !form.message.trim()) {
      toast({ title: "Title and message are required", variant: "destructive" });
      return;
    }
    try {
      await sendMut.mutateAsync({ data: { title: form.title, message: form.message, type: form.type, target: form.target } });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/notifications"] });
      setShowAdd(false);
      setForm({ title: "", message: "", type: "general", target: "all" });
      toast({ title: "Notification sent" });
    } catch (e: any) {
      toast({ title: "Error", description: (e as any).response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteItem) return;
    try {
      await deleteMut.mutateAsync({ id: deleteItem.id });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/notifications"] });
      setDeleteItem(null);
      toast({ title: "Notification deleted" });
    } catch (e: any) {
      toast({ title: "Error", description: (e as any).response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  const targetColor = (target: string) => {
    if (target === "all") return "bg-blue-500/10 text-blue-700 border-blue-500/20";
    if (target === "professors") return "bg-purple-500/10 text-purple-700 border-purple-500/20";
    if (target === "students") return "bg-emerald-500/10 text-emerald-700 border-emerald-500/20";
    if (target === "presidents") return "bg-orange-500/10 text-orange-700 border-orange-500/20";
    return "";
  };

  const typeOptions = [
    { value: "general", label: "General" },
    { value: "announcement", label: "Announcement" },
    { value: "reminder", label: "Reminder" },
    { value: "venue_change", label: "Venue Change" },
    { value: "time_update", label: "Time Update" },
  ];

  const targetOptions = [
    { value: "all", label: "Everyone" },
    { value: "students", label: "Students" },
    { value: "professors", label: "Professors" },
    { value: "presidents", label: "Presidents" },
  ];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Bell className="w-8 h-8 text-primary" />
            Notifications
          </h1>
          <p className="text-muted-foreground mt-1">Broadcast announcements to professors and students</p>
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4 mr-2" />Send Notification
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Notifications</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Audience</TableHead>
                    <TableHead>Sent</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!notifications?.length ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">No notifications sent yet</TableCell></TableRow>
                  ) : (notifications as Notification[]).map((n) => (
                    <TableRow key={n.id} className="hover:bg-muted/30">
                      <TableCell className="font-semibold">{n.title}</TableCell>
                      <TableCell className="text-muted-foreground max-w-xs truncate">{n.message}</TableCell>
                      <TableCell><Badge variant="secondary">{n.type?.replace("_", " ")}</Badge></TableCell>
                      <TableCell><Badge className={targetColor(n.target)} variant="outline">{targetOptions.find(t => t.value === n.target)?.label ?? n.target}</Badge></TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{format(new Date(n.createdAt), "dd MMM yyyy HH:mm")}</TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeleteItem(n)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Send Notification</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div>
              <Label>Title *</Label>
              <Input value={form.title} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Notification title" />
            </div>
            <div>
              <Label>Message *</Label>
              <Textarea rows={4} value={form.message} onChange={(e) => setForm(f => ({ ...f, message: e.target.value }))} placeholder="Type your message here..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Type</Label>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {typeOptions.map((t) => (
                    <Button key={t.value} size="sm" variant={form.type === t.value ? "default" : "outline"} className="text-xs" onClick={() => setForm(f => ({ ...f, type: t.value as any }))}>
                      {t.label}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <Label>Audience</Label>
                <div className="flex flex-col gap-1.5 mt-2">
                  {targetOptions.map((t) => (
                    <Button key={t.value} size="sm" variant={form.target === t.value ? "default" : "outline"} className="text-xs justify-start" onClick={() => setForm(f => ({ ...f, target: t.value as any }))}>
                      {t.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button onClick={handleSend} disabled={sendMut.isPending}>
              {sendMut.isPending ? "Sending..." : "Send Notification"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteItem} onOpenChange={(o) => !o && setDeleteItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2 text-destructive"><AlertTriangle className="w-5 h-5" />Delete Notification</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to delete "<strong>{deleteItem?.title}</strong>"?</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteItem(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteMut.isPending}>
              {deleteMut.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
