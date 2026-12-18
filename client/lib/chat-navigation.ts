export function closeChatAndNavigate(
  destination: string,
  onOpenChange: (open: boolean) => void,
  setLocation: (path: string) => void,
): void {
  onOpenChange(false);
  setLocation(destination);
}
