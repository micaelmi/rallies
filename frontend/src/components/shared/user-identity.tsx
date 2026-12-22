type UserIdentityProps = {
  name: string | null;
  username: string | null;
  avatarUrl?: string | null;
};

export function UserIdentity({ name, username, avatarUrl }: UserIdentityProps) {
  const label = name?.trim() || username || "";
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
      ) : (
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
          {label.slice(0, 2).toUpperCase()}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate font-medium">{label}</span>
        {username && <span className="block truncate text-xs text-muted-foreground">@{username}</span>}
      </span>
    </span>
  );
}
