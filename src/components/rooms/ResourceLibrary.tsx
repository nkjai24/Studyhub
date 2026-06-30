import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import api from '@/services/api';
import { 
  FileText, Upload, Download, Trash2, Pin, Eye, Search, Filter,
  FileCode, Image, Film, Music, Archive, File, ExternalLink, X, Loader2, Star
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface ResourceLibraryProps {
  roomId: string;
}

interface ResourceItem {
  _id: string;
  name: string;
  type: 'pdf' | 'ppt' | 'pptx' | 'docx' | 'doc' | 'zip' | 'image' | 'video' | 'audio' | 'other';
  url: string;
  size: number;
  isPinned: boolean;
  views: number;
  downloads: number;
  uploadedBy?: { _id: string; displayName: string; avatarUrl?: string };
  createdAt: string;
}

export function ResourceLibrary({ roomId }: ResourceLibraryProps) {
  const { user } = useAuthStore();

  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [previewResource, setPreviewResource] = useState<ResourceItem | null>(null);

  const fetchResources = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/rooms/${roomId}/resources`, {
        params: { search: search || undefined, type: filterType !== 'all' ? filterType : undefined }
      });
      if (Array.isArray(data)) setResources(data);
    } catch (err) {
      console.error("Failed to fetch resources:", err);
    } finally {
      setLoading(false);
    }
  }, [roomId, search, filterType]);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);

      // Upload to Cloudinary / backend storage
      const uploadRes = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const fileUrl = uploadRes.data.url;

      // Determine file type category
      let type: ResourceItem['type'] = 'other';
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'pdf') type = 'pdf';
      else if (['docx', 'doc'].includes(ext || '')) type = 'docx';
      else if (['pptx', 'ppt'].includes(ext || '')) type = 'pptx';
      else if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext || '')) type = 'image';
      else if (['mp4', 'webm', 'mov'].includes(ext || '')) type = 'video';
      else if (['mp3', 'wav', 'ogg'].includes(ext || '')) type = 'audio';
      else if (['zip', 'rar', '7z', 'tar'].includes(ext || '')) type = 'zip';

      // Save resource metadata
      await api.post(`/rooms/${roomId}/resources`, {
        name: file.name,
        type,
        url: fileUrl,
        size: file.size
      });

      toast.success("Resource uploaded successfully! (+10 XP)");
      fetchResources();
    } catch {
      toast.error("Upload failed");
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleTogglePin = async (id: string) => {
    try {
      await api.patch(`/resources/${id}/pin`);
      fetchResources();
    } catch {
      toast.error("Failed to toggle pin");
    }
  };

  const handleDownload = async (item: ResourceItem) => {
    try {
      await api.post(`/resources/${item._id}/download`);
      const link = document.createElement('a');
      link.href = item.url;
      link.download = item.name;
      link.target = '_blank';
      link.click();
      setResources(prev => prev.map(r => r._id === item._id ? { ...r, downloads: r.downloads + 1 } : r));
    } catch {
      window.open(item.url, '_blank');
    }
  };

  const handleView = async (item: ResourceItem) => {
    try {
      api.post(`/resources/${item._id}/view`).catch(() => {});
      setResources(prev => prev.map(r => r._id === item._id ? { ...r, views: r.views + 1 } : r));
    } catch { /* skip */ }
    setPreviewResource(item);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this resource?")) return;
    try {
      await api.delete(`/resources/${id}`);
      toast.success("Resource deleted");
      fetchResources();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete resource");
    }
  };

  const getFileIcon = (type: string) => {
    switch (type) {
      case 'pdf': return <FilePdf className="w-5 h-5 text-red-400" />;
      case 'docx': case 'doc': return <FileText className="w-5 h-5 text-blue-400" />;
      case 'pptx': case 'ppt': return <FileCode className="w-5 h-5 text-orange-400" />;
      case 'image': return <Image className="w-5 h-5 text-emerald-400" />;
      case 'video': return <Film className="w-5 h-5 text-purple-400" />;
      case 'audio': return <Music className="w-5 h-5 text-pink-400" />;
      case 'zip': return <Archive className="w-5 h-5 text-yellow-400" />;
      default: return <File className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const formatSize = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const pinnedResources = resources.filter(r => r.isPinned);
  const otherResources = resources.filter(r => !r.isPinned);

  return (
    <div className="flex-1 flex flex-col bg-[#020617] rounded-3xl border border-white/5 overflow-hidden shadow-2xl p-6 relative">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5">
        <div>
          <h2 className="text-xl font-black uppercase tracking-widest italic text-white flex items-center gap-2">
            <Archive className="w-6 h-6 text-primary" /> Room Resource Center
          </h2>
          <p className="text-xs text-muted-foreground mt-1">Shared study documents, notes, slide decks & media</p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer transition-all shadow-lg shadow-primary/20">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {uploading ? 'Uploading...' : 'Upload File'}
            <input type="file" onChange={handleFileUpload} className="hidden" disabled={uploading} />
          </label>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 py-4">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search resources..."
            className="w-full pl-10 pr-4 py-2 bg-card border border-white/10 rounded-xl text-xs text-white placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1">
          <Filter className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          {['all', 'pdf', 'docx', 'pptx', 'image', 'video', 'zip'].map(t => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all shrink-0",
                filterType === t ? "bg-primary/20 text-primary border border-primary/30" : "bg-card text-muted-foreground hover:text-white"
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto custom-scrollbar space-y-6 pt-2">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : resources.length === 0 ? (
          <div className="text-center py-20 opacity-30">
            <Archive className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="text-xs font-black uppercase tracking-widest">No resources found</p>
          </div>
        ) : (
          <>
            {/* Pinned Resources Section */}
            {pinnedResources.length > 0 && (
              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-yellow-400 mb-3 flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 fill-yellow-400" /> Pinned Resources ({pinnedResources.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {pinnedResources.map(item => (
                    <ResourceCard
                      key={item._id}
                      item={item}
                      onView={() => handleView(item)}
                      onDownload={() => handleDownload(item)}
                      onPin={() => handleTogglePin(item._id)}
                      onDelete={() => handleDelete(item._id)}
                      getFileIcon={getFileIcon}
                      formatSize={formatSize}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* All / Other Resources */}
            <div>
              {pinnedResources.length > 0 && (
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">
                  All Resources ({otherResources.length})
                </h3>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {otherResources.map(item => (
                  <ResourceCard
                    key={item._id}
                    item={item}
                    onView={() => handleView(item)}
                    onDownload={() => handleDownload(item)}
                    onPin={() => handleTogglePin(item._id)}
                    onDelete={() => handleDelete(item._id)}
                    getFileIcon={getFileIcon}
                    formatSize={formatSize}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Preview Modal */}
      <AnimatePresence>
        {previewResource && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/80 backdrop-blur-md z-50 flex flex-col p-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                {getFileIcon(previewResource.type)}
                <div>
                  <h3 className="text-sm font-black text-white">{previewResource.name}</h3>
                  <p className="text-[10px] text-muted-foreground">Uploaded by {previewResource.uploadedBy?.displayName || 'Scholar'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => handleDownload(previewResource)} className="p-2 bg-primary text-white rounded-xl text-xs font-bold flex items-center gap-1">
                  <Download className="w-4 h-4" /> Download
                </button>
                <button onClick={() => setPreviewResource(null)} className="p-2 text-muted-foreground hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 flex items-center justify-center p-4 min-h-0 overflow-auto">
              {previewResource.type === 'image' ? (
                <img src={previewResource.url} alt={previewResource.name} className="max-h-full max-w-full object-contain rounded-xl shadow-2xl" />
              ) : previewResource.type === 'video' ? (
                <video src={previewResource.url} controls className="max-h-full max-w-full rounded-xl shadow-2xl" />
              ) : previewResource.type === 'audio' ? (
                <audio src={previewResource.url} controls className="w-full max-w-md" />
              ) : previewResource.type === 'pdf' ? (
                <iframe src={previewResource.url} className="w-full h-full rounded-xl border border-white/10" title="PDF Preview" />
              ) : (
                <div className="text-center opacity-40">
                  <File className="w-16 h-16 mx-auto mb-3" />
                  <p className="text-sm font-bold uppercase tracking-widest">Preview not available for this file type</p>
                  <button onClick={() => handleDownload(previewResource)} className="mt-4 px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold">
                    Download File
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ResourceCard({ item, onView, onDownload, onPin, onDelete, getFileIcon, formatSize }: any) {
  return (
    <div className="p-4 rounded-2xl bg-card border border-white/5 hover:border-primary/30 transition-all flex flex-col justify-between group">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 shrink-0">
            {getFileIcon(item.type)}
          </div>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={onPin} title={item.isPinned ? "Unpin" : "Pin"} className={cn("p-1.5 rounded-lg hover:bg-white/10 transition-colors", item.isPinned ? "text-yellow-400 opacity-100" : "text-muted-foreground")}>
              <Pin className="w-3.5 h-3.5" />
            </button>
            <button onClick={onDelete} title="Delete" className="p-1.5 rounded-lg hover:bg-red-500/10 text-muted-foreground hover:text-red-400 transition-colors">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <h4 className="text-xs font-black uppercase tracking-tight text-white line-clamp-1 group-hover:text-primary transition-colors">{item.name}</h4>
        <p className="text-[10px] text-muted-foreground mt-1">{formatSize(item.size)} · {new Date(item.createdAt).toLocaleDateString()}</p>
      </div>

      <div className="pt-4 mt-3 border-t border-white/5 flex items-center justify-between text-[10px] font-bold text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1" title="Views"><Eye className="w-3 h-3" /> {item.views || 0}</span>
          <span className="flex items-center gap-1" title="Downloads"><Download className="w-3 h-3" /> {item.downloads || 0}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onView} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white transition-colors" title="Preview">
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button onClick={onDownload} className="p-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary transition-colors" title="Download">
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
