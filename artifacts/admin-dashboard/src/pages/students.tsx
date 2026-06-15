import { useState, useRef } from "react";
import { useListAllStudents, useAdminCreateStudent, useAdminDeleteStudent, useAdminUpdateStudent, useAdminUploadStudents, useAdminBulkSaveStudents, useAdminResetPassword, useListTgms } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Upload, Pencil, Trash2, GraduationCap, AlertTriangle, KeyRound, FileSpreadsheet, CheckCircle2, AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import * as XLSX from "xlsx";

type Student = {
  id: number;
  agNumber: string;
  name: string;
  email: string | null;
  phone: string | null;
  degree: string;
  semester: number;
  tgmId: number;
  tgmCode: string;
  role: string | null;
  isRegistered: boolean | null;
  createdAt: string;
};

type BulkStudentRow = {
  agNo: string;
  studentName: string;
  degree: string;
  semester: string;
  tgmCode: string;
  errors: string[];
};

function validateStudentRows(rows: BulkStudentRow[], existing: Student[], validTgmCodes?: Set<string>): BulkStudentRow[] {
  const existingAgNos = new Set((existing ?? []).map((s) => s.agNumber.toLowerCase()));
  const seenAgNos = new Set<string>();
  return rows.map((r) => {
    const errors: string[] = [];
    if (!r.agNo.trim()) errors.push("AG No required");
    else if (existingAgNos.has(r.agNo.toLowerCase())) errors.push("AG No already exists");
    else if (seenAgNos.has(r.agNo.toLowerCase())) errors.push("Duplicate in file");
    if (!r.studentName.trim()) errors.push("Name required");
    if (!r.degree.trim()) errors.push("Degree required");
    const sem = Number(r.semester);
    if (!r.semester || isNaN(sem) || sem < 1 || sem > 12) errors.push("Semester must be 1-12");
    if (!r.tgmCode.trim()) errors.push("TGM Code required");
    else if (validTgmCodes && validTgmCodes.size > 0 && !validTgmCodes.has(r.tgmCode.trim())) errors.push(`TGM Code not found (valid: ${[...validTgmCodes].join(", ")})`);
    if (r.agNo.trim()) seenAgNos.add(r.agNo.toLowerCase());
    return { ...r, errors };
  });
}

export default function Students() {
  const { data: students, isLoading } = useListAllStudents();
  const { data: tgms } = useListTgms();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [deleteStudent, setDeleteStudent] = useState<Student | null>(null);
  const [form, setForm] = useState({ agNumber: "", name: "", email: "", phone: "", degree: "", semester: "1", tgmCode: "" });

  const [showFormatGuide, setShowFormatGuide] = useState(false);
  const [bulkRows, setBulkRows] = useState<BulkStudentRow[]>([]);
  const [showBulkPreview, setShowBulkPreview] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  const bulkFileInputRef = useRef<HTMLInputElement>(null);

  const createMut = useAdminCreateStudent();
  const updateMut = useAdminUpdateStudent();
  const deleteMut = useAdminDeleteStudent();
  const bulkSaveMut = useAdminBulkSaveStudents();
  const resetPasswordMut = useAdminResetPassword();

  const [resetStudent, setResetStudent] = useState<Student | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const filtered = (students as Student[] | undefined)?.filter((s) => {
    const q = search.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.agNumber.toLowerCase().includes(q) || s.tgmCode.toLowerCase().includes(q) || (s.email ?? "").toLowerCase().includes(q);
  }) ?? [];

  function openEdit(s: Student) {
    setEditStudent(s);
    setForm({ agNumber: s.agNumber, name: s.name, email: s.email ?? "", phone: s.phone ?? "", degree: s.degree, semester: String(s.semester), tgmCode: s.tgmCode });
  }

  async function handleAdd() {
    try {
      await createMut.mutateAsync({ data: { agNumber: form.agNumber, name: form.name, email: form.email || undefined, phone: form.phone || undefined, degree: form.degree, semester: Number(form.semester), tgmCode: form.tgmCode } });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
      setShowAdd(false);
      toast({ title: "Student added" });
    } catch (e: any) {
      toast({ title: "Error", description: (e as any).response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  async function handleEdit() {
    if (!editStudent) return;
    try {
      await updateMut.mutateAsync({ id: editStudent.id, data: { agNumber: form.agNumber, name: form.name, email: form.email || undefined, phone: form.phone || undefined, degree: form.degree, semester: Number(form.semester), tgmCode: form.tgmCode } });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
      setEditStudent(null);
      toast({ title: "Student updated" });
    } catch (e: any) {
      toast({ title: "Error", description: (e as any).response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteStudent) return;
    try {
      await deleteMut.mutateAsync({ id: deleteStudent.id });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
      setDeleteStudent(null);
      toast({ title: "Student deleted" });
    } catch (e: any) {
      toast({ title: "Error", description: (e as any).response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  async function handleResetPassword() {
    if (!resetStudent || !newPassword) return;
    try {
      await resetPasswordMut.mutateAsync({ data: { userId: resetStudent.id, newPassword } });
      setResetStudent(null);
      setNewPassword("");
      toast({ title: "Password reset", description: `Password updated for ${resetStudent.name}` });
    } catch (e: any) {
      toast({ title: "Error", description: (e as any).response?.data?.error ?? e.message, variant: "destructive" });
    }
  }

  function handleBulkFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target?.result, { type: "binary" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const raw: any[] = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        const parsed: BulkStudentRow[] = raw.map((r) => ({
          agNo: String(r["AG No"] ?? r.agNo ?? "").trim(),
          studentName: String(r["Student Name"] ?? r.studentName ?? "").trim(),
          degree: String(r["Degree"] ?? r.degree ?? "").trim(),
          semester: String(r["Semester"] ?? r.semester ?? ""),
          tgmCode: String(r["TGM Code"] ?? r.tgmCode ?? "").trim(),
          errors: [],
        }));
        const validTgmCodes = new Set((tgms ?? []).map((t: any) => t.code));
        const validated = validateStudentRows(parsed, (students as Student[]) ?? [], validTgmCodes);
        setBulkRows(validated);
        setShowFormatGuide(false);
        setShowBulkPreview(true);
      } catch (err: any) {
        toast({ title: "File parse error", description: err.message, variant: "destructive" });
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = "";
  }

  function updateBulkRow(index: number, field: keyof Omit<BulkStudentRow, "errors">, value: string) {
    const validTgmCodes = new Set((tgms ?? []).map((t: any) => t.code));
    setBulkRows((prev) => {
      const updated = prev.map((r, i) => i === index ? { ...r, [field]: value } : r);
      return validateStudentRows(updated, (students as Student[]) ?? [], validTgmCodes);
    });
  }

  async function handleBulkSave() {
    const validRows = bulkRows.filter((r) => r.errors.length === 0);
    if (!validRows.length) return;
    setBulkSaving(true);
    try {
      const serverRows = validRows.map((r) => ({ agNo: r.agNo, studentName: r.studentName, degree: r.degree, semester: Number(r.semester), tgmCode: r.tgmCode, valid: true }));
      const result = await bulkSaveMut.mutateAsync({ data: { rows: serverRows } });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
      setShowBulkPreview(false);
      setBulkRows([]);
      const res = result as any;
      const errDetail = res.errors?.length ? ` Errors: ${res.errors.slice(0, 3).join("; ")}` : "";
      toast({ title: "Bulk upload complete", description: `${res.created} added, ${res.skipped} skipped.${errDetail}` });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setBulkSaving(false);
    }
  }

  const validCount = bulkRows.filter((r) => r.errors.length === 0).length;
  const invalidCount = bulkRows.length - validCount;

  const studentFormFields = (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>AG Number *</Label>
          <Input value={form.agNumber} onChange={(e) => setForm((f) => ({ ...f, agNumber: e.target.value }))} placeholder="AG2024001" />
        </div>
        <div>
          <Label>TGM Code *</Label>
          <Input value={form.tgmCode} onChange={(e) => setForm((f) => ({ ...f, tgmCode: e.target.value }))} placeholder="TGM-A1" />
        </div>
      </div>
      <div>
        <Label>Full Name *</Label>
        <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Student name" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Degree *</Label>
          <Input value={form.degree} onChange={(e) => setForm((f) => ({ ...f, degree: e.target.value }))} placeholder="BSc Computer Science" />
        </div>
        <div>
          <Label>Semester *</Label>
          <Input type="number" min={1} max={12} value={form.semester} onChange={(e) => setForm((f) => ({ ...f, semester: e.target.value }))} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Email</Label>
          <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="student@email.com" />
        </div>
        <div>
          <Label>Phone</Label>
          <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="+60123456789" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <GraduationCap className="w-8 h-8 text-primary" />
            Students
          </h1>
          <p className="text-muted-foreground mt-1">Manage all enrolled students across TGM groups</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowFormatGuide(true)}>
            <Upload className="w-4 h-4 mr-2" />Bulk Upload
          </Button>
          <Button onClick={() => { setForm({ agNumber: "", name: "", email: "", phone: "", degree: "", semester: "1", tgmCode: "" }); setShowAdd(true); }}>
            <Plus className="w-4 h-4 mr-2" />Add Student
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search by name, AG No, TGM..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Badge variant="secondary">{filtered.length} students</Badge>
          </div>
          {isLoading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>AG Number</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>TGM</TableHead>
                    <TableHead>Degree</TableHead>
                    <TableHead>Sem</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={8} className="text-center py-10 text-muted-foreground">No students found</TableCell></TableRow>
                  ) : filtered.map((s) => (
                    <TableRow key={s.id} className="hover:bg-muted/30">
                      <TableCell className="font-mono text-sm font-medium">{s.agNumber}</TableCell>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell><Badge variant="outline">{s.tgmCode}</Badge></TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[160px] truncate">{s.degree}</TableCell>
                      <TableCell className="text-center">{s.semester}</TableCell>
                      <TableCell>{s.role ? <Badge className="bg-purple-500/10 text-purple-700 border-purple-500/20 hover:bg-purple-500/20">{s.role}</Badge> : <span className="text-muted-foreground text-sm">—</span>}</TableCell>
                      <TableCell>{s.isRegistered ? <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20">Registered</Badge> : <Badge variant="secondary">Pending</Badge>}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-1 justify-end">
                          <Button size="icon" variant="ghost" className="h-8 w-8" title="Reset Password" onClick={() => { setResetStudent(s); setNewPassword(""); }}><KeyRound className="w-3.5 h-3.5" /></Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(s)}><Pencil className="w-3.5 h-3.5" /></Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeleteStudent(s)}><Trash2 className="w-3.5 h-3.5" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Add New Student</DialogTitle></DialogHeader>
          {studentFormFields}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button onClick={handleAdd} disabled={createMut.isPending}>
              {createMut.isPending ? "Adding..." : "Add Student"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editStudent} onOpenChange={(o) => !o && setEditStudent(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Edit Student</DialogTitle></DialogHeader>
          {studentFormFields}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditStudent(null)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={updateMut.isPending}>
              {updateMut.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={!!deleteStudent} onOpenChange={(o) => !o && setDeleteStudent(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2 text-destructive"><AlertTriangle className="w-5 h-5" />Delete Student</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to delete <strong>{deleteStudent?.name}</strong> ({deleteStudent?.agNumber})? This action cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteStudent(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteMut.isPending}>
              {deleteMut.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={!!resetStudent} onOpenChange={(o) => !o && setResetStudent(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><KeyRound className="w-5 h-5 text-primary" />Reset Password</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Set a new password for <strong>{resetStudent?.name}</strong> ({resetStudent?.agNumber}).</p>
          <div>
            <Label>New Password</Label>
            <Input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Enter new password" className="mt-1.5" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetStudent(null)}>Cancel</Button>
            <Button onClick={handleResetPassword} disabled={!newPassword || resetPasswordMut.isPending}>
              {resetPasswordMut.isPending ? "Resetting..." : "Reset Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Step 1: Format Guide */}
      <Dialog open={showFormatGuide} onOpenChange={setShowFormatGuide}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-primary" />
              Bulk Upload — Format Guide
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Prepare your XLSX/CSV file with these exact column headers in the first row:</p>
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Column</TableHead>
                    <TableHead>Required</TableHead>
                    <TableHead>Example</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[
                    { col: "AG No", req: true, ex: "AG2024001" },
                    { col: "Student Name", req: true, ex: "Ahmad bin Zaki" },
                    { col: "Degree", req: true, ex: "BSc Computer Science" },
                    { col: "Semester", req: true, ex: "3" },
                    { col: "TGM Code", req: true, ex: "TGM-001" },
                  ].map(({ col, req, ex }) => (
                    <TableRow key={col}>
                      <TableCell className="font-mono text-sm font-medium">{col}</TableCell>
                      <TableCell>{req ? <Badge variant="default" className="text-xs">Required</Badge> : <Badge variant="secondary" className="text-xs">Optional</Badge>}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{ex}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-300">
              <strong>Notes:</strong> Duplicate AG numbers and invalid TGM codes will be flagged in the preview. Students can self-register later using their AG number and TGM code.
            </div>
          </div>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setShowFormatGuide(false)}>Cancel</Button>
            <Button onClick={() => bulkFileInputRef.current?.click()}>
              <Upload className="w-4 h-4 mr-2" />Choose File
            </Button>
            <input ref={bulkFileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleBulkFileChange} />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Step 2: Preview & Edit */}
      <Dialog open={showBulkPreview} onOpenChange={(o) => { if (!o) { setShowBulkPreview(false); setBulkRows([]); } }}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Review & Edit Students</DialogTitle>
            <div className="flex items-center gap-3 mt-1">
              <span className="flex items-center gap-1 text-sm text-emerald-600"><CheckCircle2 className="w-4 h-4" />{validCount} ready</span>
              {invalidCount > 0 && <span className="flex items-center gap-1 text-sm text-destructive"><AlertCircle className="w-4 h-4" />{invalidCount} with errors</span>}
            </div>
          </DialogHeader>
          <div className="overflow-auto flex-1 mt-2 rounded-md border">
            <Table>
              <TableHeader className="bg-muted/50 sticky top-0">
                <TableRow>
                  <TableHead className="w-8">#</TableHead>
                  <TableHead>AG No *</TableHead>
                  <TableHead>Student Name *</TableHead>
                  <TableHead>Degree *</TableHead>
                  <TableHead className="w-20">Sem *</TableHead>
                  <TableHead>TGM Code *</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bulkRows.map((row, i) => (
                  <TableRow key={i} className={row.errors.length > 0 ? "bg-destructive/5" : ""}>
                    <TableCell className="text-muted-foreground text-sm">{i + 1}</TableCell>
                    <TableCell>
                      <Input value={row.agNo} onChange={(e) => updateBulkRow(i, "agNo", e.target.value)} className={`h-8 text-sm font-mono ${row.errors.some(e => e.includes("AG")) ? "border-destructive" : ""}`} />
                    </TableCell>
                    <TableCell>
                      <Input value={row.studentName} onChange={(e) => updateBulkRow(i, "studentName", e.target.value)} className={`h-8 text-sm ${row.errors.some(e => e.includes("Name")) ? "border-destructive" : ""}`} />
                    </TableCell>
                    <TableCell>
                      <Input value={row.degree} onChange={(e) => updateBulkRow(i, "degree", e.target.value)} className={`h-8 text-sm ${row.errors.some(e => e.includes("Degree")) ? "border-destructive" : ""}`} />
                    </TableCell>
                    <TableCell>
                      <Input type="number" min={1} max={12} value={row.semester} onChange={(e) => updateBulkRow(i, "semester", e.target.value)} className={`h-8 text-sm ${row.errors.some(e => e.includes("Semester")) ? "border-destructive" : ""}`} />
                    </TableCell>
                    <TableCell>
                      <Input value={row.tgmCode} onChange={(e) => updateBulkRow(i, "tgmCode", e.target.value)} className={`h-8 text-sm ${row.errors.some(e => e.includes("TGM")) ? "border-destructive" : ""}`} />
                    </TableCell>
                    <TableCell>
                      {row.errors.length === 0 ? (
                        <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 text-xs">Ready</Badge>
                      ) : (
                        <div className="space-y-0.5">
                          {row.errors.map((err, ei) => <Badge key={ei} variant="destructive" className="text-xs block">{err}</Badge>)}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => { setShowBulkPreview(false); setBulkRows([]); }}>Cancel</Button>
            <Button variant="outline" onClick={() => { setShowBulkPreview(false); setShowFormatGuide(true); }}>
              <Upload className="w-4 h-4 mr-2" />Re-upload
            </Button>
            <Button onClick={handleBulkSave} disabled={bulkSaving || validCount === 0}>
              {bulkSaving ? "Importing..." : `Import ${validCount} Student${validCount !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
