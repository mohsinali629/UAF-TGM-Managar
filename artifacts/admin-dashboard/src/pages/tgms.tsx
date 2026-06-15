import { useState } from "react";
import { useListTgms, useCreateTgm, useUpdateTgm, useDeleteTgm, useListProfessors } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Edit2, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

const tgmSchema = z.object({
  code: z.string().min(1, "Code is required"),
  day: z.enum(["tuesday", "wednesday"]),
  time: z.string().min(1, "Time is required"),
  venue: z.string().min(1, "Venue is required"),
  professorId: z.coerce.number().optional().nullable(),
});

type TgmFormValues = z.infer<typeof tgmSchema>;

export default function Tgms() {
  const { data: tgms, isLoading } = useListTgms();
  const { data: professors } = useListProfessors();
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTgmId, setEditingTgmId] = useState<number | null>(null);

  const createTgm = useCreateTgm();
  const updateTgm = useUpdateTgm();
  const deleteTgm = useDeleteTgm();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<TgmFormValues>({
    resolver: zodResolver(tgmSchema),
    defaultValues: {
      code: "",
      day: "tuesday",
      time: "",
      venue: "",
      professorId: null,
    },
  });

  const filteredTgms = tgms?.filter(t => 
    t.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.professorName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.venue.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleOpenModal = (tgm?: any) => {
    if (tgm) {
      setEditingTgmId(tgm.id);
      form.reset({
        code: tgm.code,
        day: tgm.day,
        time: tgm.time,
        venue: tgm.venue,
        professorId: tgm.professorId || undefined,
      });
    } else {
      setEditingTgmId(null);
      form.reset({
        code: "",
        day: "tuesday",
        time: "",
        venue: "",
        professorId: undefined,
      });
    }
    setIsModalOpen(true);
  };

  const onSubmit = (values: TgmFormValues) => {
    if (editingTgmId) {
      updateTgm.mutate({ id: editingTgmId, data: values }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/admin/tgms"] });
          setIsModalOpen(false);
          toast({ title: "TGM Updated successfully" });
        },
        onError: (err) => {
          toast({ title: "Failed to update", description: err.message, variant: "destructive" });
        }
      });
    } else {
      createTgm.mutate({ data: values as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/admin/tgms"] });
          setIsModalOpen(false);
          toast({ title: "TGM Created successfully" });
        },
        onError: (err) => {
          toast({ title: "Failed to create", description: err.message, variant: "destructive" });
        }
      });
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this TGM?")) {
      deleteTgm.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/admin/tgms"] });
          toast({ title: "TGM Deleted" });
        }
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">TGM Groups</h1>
          <p className="text-muted-foreground mt-1">Manage all Tutorial Group Meetings</p>
        </div>
        <Button onClick={() => handleOpenModal()} className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Create TGM
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search TGMs..."
                className="pl-8"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Venue</TableHead>
                    <TableHead>Professor</TableHead>
                    <TableHead className="text-right">Students</TableHead>
                    <TableHead className="w-[100px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTgms?.map((tgm) => (
                    <TableRow key={tgm.id}>
                      <TableCell className="font-semibold">{tgm.code}</TableCell>
                      <TableCell className="capitalize">{tgm.day}, {tgm.time}</TableCell>
                      <TableCell>{tgm.venue}</TableCell>
                      <TableCell>{tgm.professorName || <span className="text-muted-foreground italic">Unassigned</span>}</TableCell>
                      <TableCell className="text-right">{tgm.studentCount || 0}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenModal(tgm)}>
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(tgm.id)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredTgms?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No TGMs found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTgmId ? "Edit TGM" : "Create New TGM"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>TGM Code</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. IT-101" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="day"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Day</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select day" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="tuesday">Tuesday</SelectItem>
                          <SelectItem value="wednesday">Wednesday</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="time"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Time</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 10:00 AM" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="venue"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Venue</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Room 302" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="professorId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Professor Assignment</FormLabel>
                    <Select 
                      onValueChange={(val) => field.onChange(val === "none" ? null : parseInt(val))} 
                      value={field.value?.toString() || "none"}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Assign a professor" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">Unassigned</SelectItem>
                        {professors?.map(p => (
                          <SelectItem key={p.id} value={p.id.toString()}>{p.name} ({p.tgmCode})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter className="mt-6">
                <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createTgm.isPending || updateTgm.isPending}>
                  {editingTgmId ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}