import { useState, useEffect } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiService } from '@/lib/api-service';
import { Navigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Settings, Users, Key, Hash, FileText, Plus, Trash2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function AdminDashboard() {
  const { user, isLoading } = useAuthStore();
  const isAdmin = user?.role === 'admin' || user?.isAdmin;
  
  // State for invite codes
  const [inviteCodes, setInviteCodes] = useState<any[]>([]);
  const [newCode, setNewCode] = useState('');
  const [targetGroup, setTargetGroup] = useState<'school' | 'college'>('school');

  // State for channels
  const [channels, setChannels] = useState<any[]>([]);
  const [newChannelName, setNewChannelName] = useState('');
  const [channelGroup, setChannelGroup] = useState<'school' | 'college'>('school');

  // State for users
  const [profiles, setProfiles] = useState<any[]>([]);

  // State for exams
  const [exams, setExams] = useState<any[]>([]);
  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [examGroup, setExamGroup] = useState<'school' | 'college'>('school');
  const [examDuration, setExamDuration] = useState(30);
  const [questions, setQuestions] = useState([{ question: '', options: ['', '', '', ''], correct: 0 }]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchData();
  }, [isAdmin]);

  const fetchData = async () => {
    try {
      // Mocking some data for now
      setInviteCodes([
        { id: '1', code: 'FALL2024', target_group: 'college', is_active: true }
      ]);

      const { data: roomData } = await apiService.rooms.getAll();
      setChannels(roomData || []);

      // In a real app, we'd have /api/admin/users
      setProfiles([
        { id: user?.id, displayName: user?.displayName, target_group: user?.target_group }
      ]);

      setExams([
        { id: '1', title: 'Biology Mock', subject: 'Science', active: true, duration_minutes: 45, target_group: 'college' }
      ]);
    } catch (err) {
      console.error("Fetch data error:", err);
    }
  };

  if (isLoading) return <div>Loading...</div>;
  if (!isAdmin) return <Navigate to="/app" replace />;

  const handleCreateInviteCode = async (e: React.FormEvent) => {
    e.preventDefault();
    toast.info("Invite code creation migrated to backend soon");
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;

    try {
      await apiService.rooms.create({
        name: newChannelName.trim().toLowerCase().replace(/\s+/g, '-'),
        target_group: channelGroup,
      });
      toast.success('Channel created');
      setNewChannelName('');
      fetchData();
    } catch (err) {
      toast.error("Failed to create channel");
    }
  };

  const toggleInviteCode = async (id: string, active: boolean) => {
    toast.info("Toggle migrated to backend soon");
  };

  const handleAddQuestion = () => setQuestions([...questions, { question: '', options: ['', '', '', ''], correct: 0 }]);
  const handleRemoveQuestion = (idx: number) => setQuestions(questions.filter((_, i) => i !== idx));

  const handleUpdateQuestion = (idx: number, field: string, value: any, optionIdx?: number) => {
      const newQ = [...questions];
      if (field === 'question') newQ[idx].question = value;
      else if (field === 'correct') newQ[idx].correct = value;
      else if (field === 'option' && optionIdx !== undefined) newQ[idx].options[optionIdx] = value;
      setQuestions(newQ);
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    toast.info("Exam creation migrated to backend soon");
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto w-full">
      <div className="h-16 px-6 flex items-center border-b border-border">
        <Settings className="w-5 h-5 text-primary mr-2" />
        <h2 className="font-display font-bold text-foreground text-lg">Admin Dashboard</h2>
      </div>

      <div className="p-6 max-w-5xl mx-auto w-full">
        <Tabs defaultValue="invites" className="space-y-6">
          <TabsList className="bg-secondary/50 p-1">
            <TabsTrigger value="invites" className="flex items-center gap-2"><Key className="w-4 h-4"/> Invites</TabsTrigger>
            <TabsTrigger value="channels" className="flex items-center gap-2"><Hash className="w-4 h-4"/> Channels</TabsTrigger>
            <TabsTrigger value="users" className="flex items-center gap-2"><Users className="w-4 h-4"/> Users</TabsTrigger>
            <TabsTrigger value="exams" className="flex items-center gap-2"><FileText className="w-4 h-4"/> Exams</TabsTrigger>
          </TabsList>

          <TabsContent value="invites">
            <Card className="p-6 border-border mb-6">
              <h3 className="font-display font-semibold mb-4 text-foreground">Create Invite Code</h3>
              <form onSubmit={handleCreateInviteCode} className="flex gap-4 items-end">
                <div className="space-y-2 flex-1">
                  <Label>Code</Label>
                  <Input value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="e.g. FALL2024" required/>
                </div>
                <div className="space-y-2 flex-1">
                  <Label>Target Group</Label>
                  <select 
                    value={targetGroup} 
                    onChange={(e) => setTargetGroup(e.target.value as any)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="school">School</option>
                    <option value="college">College</option>
                  </select>
                </div>
                <Button type="submit">Create</Button>
              </form>
            </Card>

            <div className="space-y-3">
               <h3 className="font-display font-semibold text-foreground">Existing Codes</h3>
               {inviteCodes.map(code => (
                 <Card key={code.id} className="p-4 flex items-center justify-between">
                     <div>
                        <p className="font-mono font-bold">{code.code}</p>
                        <p className="text-sm text-muted-foreground capitalize">Group: {code.target_group}</p>
                     </div>
                     <div className="flex items-center gap-3">
                        <span className={`text-xs px-2 py-1 rounded-full ${code.is_active ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                           {code.is_active ? 'Active' : 'Inactive'}
                        </span>
                        <Button variant="outline" size="sm" onClick={() => toggleInviteCode(code.id, code.is_active)}>
                            {code.is_active ? 'Disable' : 'Enable'}
                        </Button>
                     </div>
                 </Card>
               ))}
            </div>
          </TabsContent>

          <TabsContent value="channels">
            <Card className="p-6 border-border mb-6">
              <h3 className="font-display font-semibold mb-4 text-foreground">Create Channel</h3>
              <form onSubmit={handleCreateChannel} className="flex gap-4 items-end">
                <div className="space-y-2 flex-1">
                  <Label>Name</Label>
                  <Input value={newChannelName} onChange={(e) => setNewChannelName(e.target.value)} placeholder="e.g. computer-science" required/>
                </div>
                <div className="space-y-2 flex-1">
                  <Label>Group</Label>
                  <select 
                    value={channelGroup} 
                    onChange={(e) => setChannelGroup(e.target.value as any)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="school">School</option>
                    <option value="college">College</option>
                  </select>
                </div>
                <Button type="submit">Create</Button>
              </form>
            </Card>

            <div className="grid grid-cols-2 gap-4">
              {channels.map(chan => (
                 <Card key={chan.id} className="p-4 flex flex-col justify-center">
                    <p className="font-semibold text-foreground flex items-center gap-2"><Hash className="w-4 h-4 text-muted-foreground"/> {chan.name}</p>
                    <p className="text-xs text-muted-foreground mt-1 capitalize">{chan.channel_group}</p>
                 </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="users">
              <div className="space-y-3">
                 {profiles.map(prof => (
                    <Card key={prof.id} className="p-4 flex items-center gap-4">
                       <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                          {prof.displayName?.charAt(0).toUpperCase() || prof.display_name?.charAt(0).toUpperCase() || '?'}
                       </div>
                       <div>
                          <p className="font-medium text-foreground">{prof.displayName || prof.display_name}</p>
                          <p className="text-sm text-muted-foreground capitalize">Group: {prof?.target_group || 'None'}</p>
                       </div>
                    </Card>
                 ))}
              </div>
          </TabsContent>

          <TabsContent value="exams">
            <Card className="p-6 border-border mb-6">
               <h3 className="font-display font-semibold mb-4 text-foreground">Create New Exam</h3>
               <form onSubmit={handleCreateExam} className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-2">
                        <Label>Title</Label>
                        <Input value={examTitle} onChange={(e) => setExamTitle(e.target.value)} placeholder="Midterm Exam" required/>
                     </div>
                     <div className="space-y-2">
                        <Label>Subject</Label>
                        <Input value={examSubject} onChange={(e) => setExamSubject(e.target.value)} placeholder="Mathematics" required/>
                     </div>
                     <div className="space-y-2">
                        <Label>Duration (Minutes)</Label>
                        <Input type="number" value={examDuration} onChange={(e) => setExamDuration(Number(e.target.value))} min={5} required/>
                     </div>
                     <div className="space-y-2">
                        <Label>Target Group</Label>
                        <select 
                          value={examGroup} 
                          onChange={(e) => setExamGroup(e.target.value as any)}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="school">School</option>
                          <option value="college">College</option>
                        </select>
                     </div>
                  </div>

                  <div className="space-y-4">
                     <div className="flex items-center justify-between">
                        <Label className="text-lg">Questions</Label>
                        <Button type="button" variant="outline" size="sm" onClick={handleAddQuestion}><Plus className="w-4 h-4 mr-1"/> Add Question</Button>
                     </div>
                     {questions.map((q, qIndex) => (
                        <Card key={qIndex} className="p-4 bg-secondary/20 relative">
                           <button type="button" onClick={() => handleRemoveQuestion(qIndex)} className="absolute top-4 right-4 text-destructive hover:opacity-80">
                              <Trash2 className="w-4 h-4" />
                           </button>
                           <div className="space-y-4">
                              <div className="space-y-2 pr-8">
                                 <Label>Question {qIndex + 1}</Label>
                                 <Input value={q.question} onChange={(e) => handleUpdateQuestion(qIndex, 'question', e.target.value)} placeholder="What is..." required/>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                 {q.options.map((opt, oIndex) => (
                                    <div key={oIndex} className="flex gap-2 items-center">
                                       <input 
                                          type="radio" 
                                          name={`correct-${qIndex}`} 
                                          checked={q.correct === oIndex} 
                                          onChange={() => handleUpdateQuestion(qIndex, 'correct', oIndex)}
                                          className="w-4 h-4"
                                       />
                                       <Input value={opt} onChange={(e) => handleUpdateQuestion(qIndex, 'option', e.target.value, oIndex)} placeholder={`Option ${oIndex + 1}`} required/>
                                    </div>
                                 ))}
                              </div>
                           </div>
                        </Card>
                     ))}
                  </div>
                  
                  <Button type="submit" className="w-full">Publish Exam</Button>
               </form>
            </Card>

            <div className="grid grid-cols-2 gap-4">
               {exams.map(test => (
                  <Card key={test.id} className="p-4">
                     <p className="font-semibold text-foreground flex items-center justify-between">
                        <span>{test.title}</span>
                        <span className={`text-xs px-2 py-1 rounded-full ${test.active ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                           {test.active ? 'Active' : 'Inactive'}
                        </span>
                     </p>
                     <p className="text-sm text-muted-foreground mt-1">{test.subject} · {test.duration_minutes} min</p>
                     <p className="text-xs text-muted-foreground mt-1 capitalize">Group: {test.test_group}</p>
                  </Card>
               ))}
            </div>
          </TabsContent>

        </Tabs>
      </div>
    </div>
  );
}
