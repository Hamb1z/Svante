// Svenska översättningar och kategori-data
export const CATEGORIES: { id: string; label: string; icon: string }[] = [
  { id: "grasklippning", label: "Gräsklippning", icon: "leaf-outline" },
  { id: "snoskottning", label: "Snöskottning", icon: "snow-outline" },
  { id: "flytthjalp", label: "Flytthjälp", icon: "cube-outline" },
  { id: "skraphamtning", label: "Skräphämtning", icon: "trash-outline" },
  { id: "bilrekond", label: "Bilrekond", icon: "car-outline" },
  { id: "montering", label: "Montering", icon: "construct-outline" },
  { id: "fonsterputsning", label: "Fönsterputsning", icon: "sparkles-outline" },
  { id: "ovrigt", label: "Övrigt", icon: "ellipsis-horizontal" },
];

export function catLabel(id: string): string {
  return CATEGORIES.find(c => c.id === id)?.label || id;
}

export function catIcon(id: string): string {
  return CATEGORIES.find(c => c.id === id)?.icon || "ellipsis-horizontal";
}

export const STATUS_SV: Record<string, string> = {
  open: "ÖPPEN",
  accepted: "ACCEPTERAT",
  completed: "SLUTFÖRT",
  cancelled: "AVBRUTET",
  pending: "VÄNTAR",
  rejected: "AVVISAD",
};
