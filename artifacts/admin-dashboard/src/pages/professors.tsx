import { useState, useRef } from "react";
import { useListProfessors, useCreateProfessor, useUpdateProfessor, useDeleteProfessor, useUploadProfessors } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Edit2, Trash2, Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import * as XLSX from "xlsx";

const professorSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email"),
  phone: z.string().min(1, "Phone is required"),
  tgmCode: z.string().min(1, "TGM Code is required"),
  temporaryPassword: z.string().optional(),
});

type ProfessorFormValues = z.infer<typeof professorSchema>;

type BulkProfRow = {
  name: string;
  email: string;
  phone: string;
  tgmCode: string;
  errors: string[];
};

function validateProfRows(rows: BulkProfRow[], existing: any[]): BulkProfRow[] {
  const existingEmails = new Set((existing ?? []).map((p: any) => (p.email ?? "").toLowerCase()));
  const seenEmails = new Set<string>();
  return rows.map((r) => {
    const errors: string[] = [];
    if (!r.name.trim()) errors.push("Name required");
    if (!r.email.trim()) errors.push("Email required");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) errors.push("Invalid email");
    else if (existingEmails.has(r.email.toLowerCase())) errors.push("Email already exists");
    else if (seenEmails.has(r.email.toLowerCase())) errors.push("Duplicate in file");
    if (!r.phone.trim()) errors.push("Phone required");
    if (!r.tgmCode.trim()) errors.push("TGM Code required");
    if (r.email.trim()) seenEmails.add(r.email.toLowerCase());
    return { ...r, errors };
  });
}

export default function Professors() {
  const { data: professors, isLoading } = useListProfessors();
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProfId, setEditingProfId] = useState<number | null>(null);

  const [showFormatGuide, setShowFormatGuide] = useState(false);
  const [bulkRows, setBulkRows] = useState<BulkProfRow[]>([]);
  const [showBulkPreview, setShowBulkPreview] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bulkFileInputRef = useRef<HTMLInputElement>(null);

  const createProfessor = useCreateProfessor();
  const updateProfessor = useUpdateProfessor();
  const deleteProfessor = useDeleteProfessor();
  const uploadProfessors = useUploadProfessors();

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<ProfessorFormValues>({
    resolver: zodResolver(professorSchema),
    defaultValues: { name: "", email: "", phone: "", tgmCode: "", temporaryPassword: "" },
  });

  const filteredProfessors = professors?.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.tgmCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleExportXLSX = () => {
    if (!professors || professors.length === 0) return;
    const rows = professors.map(p => ({ "Name": p.name, "Email": p.email, "Phone": p.phone, "TGM Code": p.tgmCode }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Professors");
    XLSX.writeFile(wb, "professors.xlsx");
  };

  const handleOpenModal = (prof?: any) => {
    if (prof) {
      setEditingProfId(prof.id);
      form.reset({ name: prof.name, email: prof.email, phone: prof.phone, tgmCode: prof.tgmCode, temporaryPassword: undefined });
    } else {
      setEditingProfId(null);
      form.reset({ name: "", email: "", phone: "", tgmCode: "", temporaryPassword: "Prof@123" });
    }
    setIsModalOpen(true);
  };

  const onSubmit = (values: ProfessorFormValues) => {
    if (editingProfId) {
      const { temporaryPassword, ...updateData } = values;
      updateProfessor.mutate({ id: editingProfId, data: updateData }, {
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/professors"] }); setIsModalOpen(false); toast({ title: "Professor updated" }); },
        onError: (err) => toast({ title: "Failed to update", description: err.message, variant: "destructive" }),
      });
    } else {
      createProfessor.mutate({ data: values as any }, {
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/professors"] }); setIsModalOpen(false); toast({ title: "Professor created" }); },
        onError: (err) => toast({ title: "Failed to create", description: err.message, variant: "destructive" }),
      });
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("Delete this professor?")) {
      deleteProfessor.mutate({ id }, {
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/professors"] }); toast({ title: "Professor deleted" }); },
      });
    }
  };

  const handleBulkFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target?.result, { type: "binary" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const raw: any[] = XLSX.utils.sheet_to_json(ws, { defval: "" });
        const parsed: BulkProfRow[] = raw.map((r) => ({
          name: String(r["Name"] ?? r.name ?? "").trim(),
          email: String(r["Email"] ?? r.email ?? "").trim(),
          phone: String(r["Phone"] ?? r.phone ?? "").trim(),
          tgmCode: String(r["TGM Code"] ?? r.tgmCode ?? "").trim(),
          errors: [],
        }));
        const validated = validateProfRows(parsed, professors ?? []);
        setBulkRows(validated);
        setShowFormatGuide(false);
        setShowBulkPreview(true);
      } catch (err: any) {
        toast({ title: "File parse error", description: err.message, variant: "destructive" });
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = "";
  };

  const updateBulkRow = (index: number, field: keyof Omit<BulkProfRow, "errors">, value: string) => {
    setBulkRows((prev) => {
      const updated = prev.map((r, i) => i === index ? { ...r, [field]: value } : r);
      return validateProfRows(updated, professors ?? []);
    });
  };

  const handleBulkAdd = async () => {
    const validRows = bulkRows.filter((r) => r.errors.length === 0);
    if (!validRows.length) return;
    setBulkLoading(true);
    try {
      const rows = validRows.map((r) => ({ name: r.name, email: r.email, phone: r.phone, tgmCode: r.tgmCode, temporaryPassword: "Prof@123" }));
      const res = await uploadProfessors.mutateAsync({ data: { rows } });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/professors"] });
      setShowBulkPreview(false);
      setBulkRows([]);
      toast({ title: "Bulk upload complete", description: `Created: ${res.created}, Skipped: ${res.skipped}` });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setBulkLoading(false);
    }
  };

  const validCount = bulkRows.filter((r) => r.errors.length === 0).length;
  const invalidCount = bulkRows.length - validCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Professors</h1>
          <p className="text-muted-foreground mt-1">Manage teaching staff</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportXLSX} disabled={!professors?.length}>
            <Download className="w-4 h-4 mr-2" />Export XLSX
          </Button>
          <Button variant="outline" onClick={() => setShowFormatGuide(true)}>
            <Upload className="w-4 h-4 mr-2" />Bulk Upload
          </Button>
          <Button onClick={() => handleOpenModal()}>
            <Plus className="w-4 h-4 mr-2" />Add Professor
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="flex items-center mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search professors..." className="pl-8" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
          </div>
          {isLoading ? (
            <div className="space-y-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>TGM Code</TableHead>
                    <TableHead className="w-[100px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProfessors?.map((prof) => (
                    <TableRow key={prof.id}>
                      <TableCell className="font-semibold">{prof.name}</TableCell>
                      <TableCell>{prof.email}</TableCell>
                      <TableCell>{prof.phone}</TableCell>
                      <TableCell>{prof.tgmCode}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenModal(prof)}><Edit2 className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(prof.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredProfessors?.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No professors found.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Professor */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingProfId ? "Edit Professor" : "Add Professor"}</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Full Name</FormLabel><FormControl><Input placeholder="John Doe" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="john@university.edu" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="phone" render={({ field }) => (
                  <FormItem><FormLabel>Phone</FormLabel><FormControl><Input placeholder="+1234567890" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              <FormField control={form.control} name="tgmCode" render={({ field }) => (
                <FormItem><FormLabel>TGM Code</FormLabel><FormControl><Input placeholder="e.g. IT-101" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              {!editingProfId && (
                <FormField control={form.control} name="temporaryPassword" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Temporary Password</FormLabel>
                    <FormControl><Input type="text" {...field} /></FormControl>
                    <CardDescription>The professor must change this on first login.</CardDescription>
                    <FormMessage />
                  </FormItem>
                )} />
              )}
              <DialogFooter className="mt-6">
                <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createProfessor.isPending || updateProfessor.isPending}>
                  {editingProfId ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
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
                    { col: "Name", req: true, ex: "Dr. Ahmad Zaidi" },
                    { col: "Email", req: true, ex: "ahmad@university.edu" },
                    { col: "Phone", req: true, ex: "+60123456789" },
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
              <strong>Notes:</strong> Duplicate emails and invalid TGM codes will be flagged in the preview. The default password will be <code className="font-mono">Prof@123</code>.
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
            <DialogTitle>Review & Edit Professors</DialogTitle>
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
                  <TableHead>Name *</TableHead>
                  <TableHead>Email *</TableHead>
                  <TableHead>Phone *</TableHead>
                  <TableHead>TGM Code *</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bulkRows.map((row, i) => (
                  <TableRow key={i} className={row.errors.length > 0 ? "bg-destructive/5" : ""}>
                    <TableCell className="text-muted-foreground text-sm">{i + 1}</TableCell>
                    <TableCell>
                      <Input value={row.name} onChange={(e) => updateBulkRow(i, "name", e.target.value)} className={`h-8 text-sm ${row.errors.some(e => e.includes("Name")) ? "border-destructive" : ""}`} />
                    </TableCell>
                    <TableCell>
                      <Input value={row.email} onChange={(e) => updateBulkRow(i, "email", e.target.value)} className={`h-8 text-sm ${row.errors.some(e => e.toLowerCase().includes("email") || e.includes("Duplicate")) ? "border-destructive" : ""}`} />
                    </TableCell>
                    <TableCell>
                      <Input value={row.phone} onChange={(e) => updateBulkRow(i, "phone", e.target.value)} className={`h-8 text-sm ${row.errors.some(e => e.includes("Phone")) ? "border-destructive" : ""}`} />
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
            <Button onClick={() => { setShowBulkPreview(false); setShowFormatGuide(true); }} variant="outline">
              <Upload className="w-4 h-4 mr-2" />Re-upload
            </Button>
            <Button onClick={handleBulkAdd} disabled={bulkLoading || validCount === 0}>
              {bulkLoading ? "Adding..." : `Add ${validCount} Professor${validCount !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
