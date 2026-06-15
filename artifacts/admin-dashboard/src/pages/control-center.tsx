import { useState } from "react";
import { useListSemesters, useGetActiveSemester, useEnrollNewSemester, useAdminResetPassword, useCreateAdmin } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Settings2, RefreshCw, ShieldCheck, UserPlus, Calendar, AlertTriangle, ChevronRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

type Semester = { id: number; name: string; isActive: boolean; startedAt: string; endedAt: string | null };

export default function ControlCenter() {
  const { data: semesters, isLoading: semLoading } = useListSemesters();
  const { data: activeSemester } = useGetActiveSemester();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [showEnroll, setShowEnroll] = useState(false);
  const [enrollForm, setEnrollForm] = useState({ semesterName: "", adminPassword: "", confirmation: "" });
  const [showResetPw, setShowResetPw] = useState(false);
  const [resetForm, setResetForm] = useState({ userId: "", newPassword: "" });
  const [showCreateAdmin, setShowCreateAdmin] = useState(false);
  const [adminForm, setAdminForm] = useState({ name: "", email: "", password: "" });

  const enrollMut = useEnrollNewSemester();
  const resetMut = useAdminResetPassword();
  const createAdminMut = useCreateAdmin();

  async function handleEnroll() {
    try {
      const result = await enrollMut.mutateAsync({ data: { semesterName: enrollForm.semesterName, adminPassword: enrollForm.adminPassword, confirmation: enrollForm.confirmation } });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/semesters"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/semesters/active"] });
      setShowEnroll(false);
      setEnrollForm({ semesterName: "", adminPassword: "", confirmation: "" });
      toast({ title: `Semester enrolled: ${(result as any).newSemester?.name}`, description: `${(result as any).sessionsArchived} sessions archived, ${(result as any).studentsReset} students reset` });
    } catch (e: any) {
      toast({ title: "Error", description: e.response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  async function handleResetPw() {
    const uid = Number(resetForm.userId);
    if (!uid) { toast({ title: "Enter a valid user ID", variant: "destructive" }); return; }
    try {
      await resetMut.mutateAsync({ data: { userId: uid, newPassword: resetForm.newPassword } });
      setShowResetPw(false);
      setResetForm({ userId: "", newPassword: "" });
      toast({ title: "Password reset successfully" });
    } catch (e: any) {
      toast({ title: "Error", description: e.response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  async function handleCreateAdmin() {
    try {
      await createAdminMut.mutateAsync({ data: { name: adminForm.name, email: adminForm.email, password: adminForm.password } });
      setShowCreateAdmin(false);
      setAdminForm({ name: "", email: "", password: "" });
      toast({ title: "New admin account created" });
    } catch (e: any) {
      toast({ title: "Error", description: e.response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  const active = activeSemester as Semester | undefined;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Settings2 className="w-8 h-8 text-primary" />
          Control Center
        </h1>
        <p className="text-muted-foreground mt-1">Semester management, password resets, and system administration</p>
      </div>

      {/* Active Semester Banner */}
      {active && (
        <div className="flex items-center gap-3 p-4 rounded-lg border bg-card">
          <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
          <div>
            <div className="font-semibold text-sm">Active Semester</div>
            <div className="text-muted-foreground text-sm">{active.name} — started {format(new Date(active.startedAt), "dd MMM yyyy")}</div>
          </div>
          <Badge className="ml-auto bg-emerald-500/10 text-emerald-700 border-emerald-500/20" variant="outline">Live</Badge>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {/* Enroll New Semester */}
        <Card className="border-orange-200 dark:border-orange-900/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <RefreshCw className="w-4 h-4 text-orange-500" />
              New Semester Enrollment
            </CardTitle>
            <CardDescription>Archive current attendance data and begin a new semester</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground mb-4">This action will delete all attendance sessions and records for the current semester.</p>
            <Button variant="outline" className="w-full border-orange-300 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20" onClick={() => setShowEnroll(true)}>
              <ChevronRight className="w-4 h-4 mr-1" />Enroll New Semester
            </Button>
          </CardContent>
        </Card>

        {/* Reset Password */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="w-4 h-4 text-blue-500" />
              Reset User Password
            </CardTitle>
            <CardDescription>Force-reset password for any professor or student account</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground mb-4">The user will be required to change their password on next login (for professors).</p>
            <Button variant="outline" className="w-full" onClick={() => setShowResetPw(true)}>
              <ChevronRight className="w-4 h-4 mr-1" />Reset Password
            </Button>
          </CardContent>
        </Card>

        {/* Create Admin */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="w-4 h-4 text-purple-500" />
              Create Admin Account
            </CardTitle>
            <CardDescription>Add a new administrator with full system access</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground mb-4">Admins have full access to all system features and data.</p>
            <Button variant="outline" className="w-full" onClick={() => setShowCreateAdmin(true)}>
              <ChevronRight className="w-4 h-4 mr-1" />Create Admin
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Semester History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-muted-foreground" />
            Semester History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {semLoading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : !(semesters as any[])?.length ? (
            <div className="text-center py-8 text-muted-foreground">No semesters recorded yet</div>
          ) : (
            <div className="space-y-2">
              {(semesters as Semester[]).map((s) => (
                <div key={s.id} className="flex items-center gap-4 p-3 rounded-lg border bg-card">
                  <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${s.isActive ? "bg-emerald-500" : "bg-muted-foreground/30"}`} />
                  <div className="flex-1">
                    <div className="font-medium text-sm">{s.name}</div>
                    <div className="text-xs text-muted-foreground">
                      Started {format(new Date(s.startedAt), "dd MMM yyyy")}
                      {s.endedAt && ` · Ended ${format(new Date(s.endedAt), "dd MMM yyyy")}`}
                    </div>
                  </div>
                  {s.isActive ? (
                    <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20" variant="outline">Active</Badge>
                  ) : (
                    <Badge variant="secondary">Past</Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Enroll Dialog */}
      <Dialog open={showEnroll} onOpenChange={setShowEnroll}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-orange-600"><AlertTriangle className="w-5 h-5" />Enroll New Semester</DialogTitle>
            <DialogDescription>This will archive current attendance data and start a fresh semester. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div>
              <Label>New Semester Name *</Label>
              <Input value={enrollForm.semesterName} onChange={(e) => setEnrollForm(f => ({ ...f, semesterName: e.target.value }))} placeholder="e.g. Fall Semester 2026" />
            </div>
            <div>
              <Label>Admin Password *</Label>
              <Input type="password" value={enrollForm.adminPassword} onChange={(e) => setEnrollForm(f => ({ ...f, adminPassword: e.target.value }))} placeholder="Your admin password" />
            </div>
            <div>
              <Label>Confirmation Phrase *</Label>
              <Input value={enrollForm.confirmation} onChange={(e) => setEnrollForm(f => ({ ...f, confirmation: e.target.value }))} placeholder='Type: "I approve to enroll in next semester"' />
              <p className="text-xs text-muted-foreground mt-1">Must type exactly: <em>I approve to enroll in next semester</em></p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEnroll(false)}>Cancel</Button>
            <Button className="bg-orange-600 hover:bg-orange-700" onClick={handleEnroll} disabled={enrollMut.isPending}>
              {enrollMut.isPending ? "Processing..." : "Confirm Enrollment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={showResetPw} onOpenChange={setShowResetPw}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Reset User Password</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div>
              <Label>User ID *</Label>
              <Input type="number" value={resetForm.userId} onChange={(e) => setResetForm(f => ({ ...f, userId: e.target.value }))} placeholder="Enter user ID" />
            </div>
            <div>
              <Label>New Password *</Label>
              <Input type="password" value={resetForm.newPassword} onChange={(e) => setResetForm(f => ({ ...f, newPassword: e.target.value }))} placeholder="New password" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetPw(false)}>Cancel</Button>
            <Button onClick={handleResetPw} disabled={resetMut.isPending}>
              {resetMut.isPending ? "Resetting..." : "Reset Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Admin Dialog */}
      <Dialog open={showCreateAdmin} onOpenChange={setShowCreateAdmin}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Create Admin Account</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div>
              <Label>Full Name *</Label>
              <Input value={adminForm.name} onChange={(e) => setAdminForm(f => ({ ...f, name: e.target.value }))} placeholder="Admin name" />
            </div>
            <div>
              <Label>Email *</Label>
              <Input type="email" value={adminForm.email} onChange={(e) => setAdminForm(f => ({ ...f, email: e.target.value }))} placeholder="admin@tgm.edu" />
            </div>
            <div>
              <Label>Password *</Label>
              <Input type="password" value={adminForm.password} onChange={(e) => setAdminForm(f => ({ ...f, password: e.target.value }))} placeholder="Password" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateAdmin(false)}>Cancel</Button>
            <Button onClick={handleCreateAdmin} disabled={createAdminMut.isPending}>
              {createAdminMut.isPending ? "Creating..." : "Create Admin"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
