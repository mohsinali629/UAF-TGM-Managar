import { useState } from "react";
import { useGetAttendanceReport, useGetFineReport, useListTgms } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Printer } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Reports() {
  const [selectedTgmId, setSelectedTgmId] = useState<number | undefined>(undefined);
  const { data: tgms } = useListTgms();
  const { data: attendanceReport, isLoading: isAttLoading } = useGetAttendanceReport({ tgmId: selectedTgmId });
  const { data: fineReport, isLoading: isFineLoading } = useGetFineReport({ tgmId: selectedTgmId });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Institutional Reports</h1>
          <p className="text-muted-foreground mt-1">Exportable attendance and fine data</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Select 
            value={selectedTgmId?.toString() || "all"} 
            onValueChange={(val) => setSelectedTgmId(val === "all" ? undefined : parseInt(val))}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All TGM Groups" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All TGM Groups</SelectItem>
              {tgms?.map(t => (
                <SelectItem key={t.id} value={t.id.toString()}>{t.code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="w-4 h-4 mr-2" />
            Print / PDF
          </Button>
        </div>
      </div>

      <Tabs defaultValue="attendance" className="w-full">
        <TabsList className="print:hidden">
          <TabsTrigger value="attendance">Attendance Report</TabsTrigger>
          <TabsTrigger value="fines">Fines & Penalties</TabsTrigger>
        </TabsList>
        
        <TabsContent value="attendance" className="mt-6">
          <Card>
            <CardHeader className="print:hidden">
              <CardTitle>Attendance Master List</CardTitle>
              <CardDescription>Comprehensive attendance records across selected groups</CardDescription>
            </CardHeader>
            <div className="hidden print:block p-6 border-b">
              <h2 className="text-2xl font-bold text-center">TGM Attendance Report</h2>
              <p className="text-center text-muted-foreground mt-1">
                {selectedTgmId ? `Filtered by TGM: ${tgms?.find(t => t.id === selectedTgmId)?.code}` : "All Groups"}
              </p>
            </div>
            <CardContent className="print:p-6">
              {isAttLoading ? (
                <div className="space-y-4 pt-4">
                  {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : (
                <div className="rounded-md border print:border-none">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>AG Number</TableHead>
                        <TableHead>Student Name</TableHead>
                        <TableHead>TGM Code</TableHead>
                        <TableHead className="text-right">Present</TableHead>
                        <TableHead className="text-right">Absent</TableHead>
                        <TableHead className="text-right">Leave</TableHead>
                        <TableHead className="text-right">Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {attendanceReport?.map((row) => (
                        <TableRow key={row.studentId}>
                          <TableCell className="font-mono text-xs">{row.agNumber}</TableCell>
                          <TableCell className="font-medium">{row.name}</TableCell>
                          <TableCell>{row.tgmCode}</TableCell>
                          <TableCell className="text-right text-emerald-600">{row.present}</TableCell>
                          <TableCell className="text-right text-rose-600">{row.absent}</TableCell>
                          <TableCell className="text-right text-amber-600">{row.leave}</TableCell>
                          <TableCell className="text-right font-bold">
                            <span className={row.attendanceRate < 75 ? 'text-rose-600' : 'text-emerald-600'}>
                              {row.attendanceRate}%
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                      {(!attendanceReport || attendanceReport.length === 0) && (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            No records found.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fines" className="mt-6">
          <Card>
            <CardHeader className="print:hidden">
              <CardTitle>Fines Report</CardTitle>
              <CardDescription>Penalty calculations based on excessive absences</CardDescription>
            </CardHeader>
            <div className="hidden print:block p-6 border-b">
              <h2 className="text-2xl font-bold text-center">TGM Fines Report</h2>
              <p className="text-center text-muted-foreground mt-1">
                {selectedTgmId ? `Filtered by TGM: ${tgms?.find(t => t.id === selectedTgmId)?.code}` : "All Groups"}
              </p>
            </div>
            <CardContent className="print:p-6">
              {isFineLoading ? (
                <div className="space-y-4 pt-4">
                  {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : (
                <div className="rounded-md border print:border-none">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>AG Number</TableHead>
                        <TableHead>Student Name</TableHead>
                        <TableHead>TGM Code</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead className="text-right">Total Absences</TableHead>
                        <TableHead className="text-right">Fine Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {fineReport?.filter(row => row.fineAmount > 0).map((row) => (
                        <TableRow key={row.studentId}>
                          <TableCell className="font-mono text-xs">{row.agNumber}</TableCell>
                          <TableCell className="font-medium">{row.name}</TableCell>
                          <TableCell>{row.tgmCode}</TableCell>
                          <TableCell>
                            {row.isManagementRole ? (
                              <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-1 rounded">Management</span>
                            ) : "Member"}
                          </TableCell>
                          <TableCell className="text-right text-rose-600 font-bold">{row.totalAbsences}</TableCell>
                          <TableCell className="text-right font-bold text-lg text-foreground">
                            ${row.fineAmount.toFixed(2)}
                          </TableCell>
                        </TableRow>
                      ))}
                      {(!fineReport || fineReport.filter(r => r.fineAmount > 0).length === 0) && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                            No fines to report.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}