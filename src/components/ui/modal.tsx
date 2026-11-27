"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function Modal({ open, onChange, title, description, children }: {
  open: boolean; onChange: (open: boolean) => void; title: string; description: string; children: ReactNode;
}) {
  return <Dialog.Root open={open} onOpenChange={onChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="modal-overlay" />
      <Dialog.Content className="modal">
        <Dialog.Close asChild><button className="icon-button modal-close" aria-label="Close dialog"><X size={20} /></button></Dialog.Close>
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Description>{description}</Dialog.Description>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
