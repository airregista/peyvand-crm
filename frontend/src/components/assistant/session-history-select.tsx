"use client";

import React, { useState } from "react";
import {
  MessageSquare,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { AiChatSessionItem } from "@/lib/ai-api";
import { toPersianDigits } from "@/lib/formatters";

interface SessionHistorySelectProps {
  sessions: AiChatSessionItem[];
  activeSessionId?: string;
  onSelectSession: (sessionId: string) => void;
  onCreateNewSession: () => void;
  onRenameSession: (sessionId: string, newTitle: string) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  loading?: boolean;
}

export function SessionHistorySelect({
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateNewSession,
  onRenameSession,
  onDeleteSession,
  loading,
}: SessionHistorySelectProps) {
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const startRename = (session: AiChatSessionItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingSessionId(session.id);
    setEditTitle(session.title);
  };

  const handleSaveRename = async (sessionId: string, e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editTitle.trim()) return;
    try {
      setActionLoading(true);
      await onRenameSession(sessionId, editTitle.trim());
      setEditingSessionId(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      setActionLoading(true);
      await onDeleteSession(deleteConfirmId);
      setDeleteConfirmId(null);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="w-full font-vazirmatn text-right" dir="rtl">
      {/* Top action row: + New Chat button & Session status */}
      <div className="p-2 border-b border-border/60 flex items-center justify-between gap-2 bg-muted/20">
        <Button
          size="sm"
          variant="accent"
          onClick={onCreateNewSession}
          disabled={loading}
          className="h-8 px-3 rounded-xl text-xs gap-1.5 font-bold"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>گفتگوی جدید</span>
        </Button>

        <span className="text-[11px] text-muted-foreground font-medium">
          {toPersianDigits(sessions.length)} گفتگو
        </span>
      </div>

      {/* Sessions List */}
      <div className="max-h-56 overflow-y-auto p-1.5 space-y-1">
        {sessions.map((s) => {
          const isActive = s.id === activeSessionId;
          const isEditing = s.id === editingSessionId;

          if (isEditing) {
            return (
              <form
                key={s.id}
                onSubmit={(e) => handleSaveRename(s.id, e)}
                className="p-1.5 rounded-xl border border-primary/50 bg-background flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <Input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="h-7 text-xs px-2 flex-1 font-bold"
                  autoFocus
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="ghost"
                  disabled={actionLoading}
                  className="h-7 w-7 p-0 text-emerald-600"
                >
                  <Check className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditingSessionId(null)}
                  className="h-7 w-7 p-0 text-muted-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </form>
            );
          }

          return (
            <div
              key={s.id}
              onClick={() => onSelectSession(s.id)}
              className={`p-2 rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                isActive
                  ? "bg-accent/15 border border-accent/40 font-bold text-foreground"
                  : "hover:bg-muted/50 border border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <MessageSquare className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-accent" : "text-muted-foreground/70"}`} />
                <span className="truncate">{s.title}</span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => startRename(s, e)}
                  className="h-6 w-6 p-0 hover:bg-background/80 text-muted-foreground hover:text-foreground rounded-md"
                  title="ویرایش عنوان"
                >
                  <Edit2 className="h-3 w-3" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteConfirmId(s.id);
                  }}
                  className="h-6 w-6 p-0 hover:bg-destructive/10 text-muted-foreground hover:text-destructive rounded-md"
                  title="حذف گفتگو"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <DialogContent className="sm:max-w-xs font-vazirmatn text-right" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-foreground">
              حذف نشست گفتگو
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground leading-relaxed">
            آیا از حذف این گفتگو و پیام‌های مرتبط با آن اطمینان دارید؟ این عملیات غیرقابل بازگشت است.
          </p>
          <DialogFooter className="flex-row items-center justify-end gap-2 pt-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDeleteConfirmId(null)}
              className="text-xs h-8 px-3"
            >
              انصراف
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={actionLoading}
              onClick={handleConfirmDelete}
              className="text-xs h-8 px-3"
            >
              حذف گفتگو
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
