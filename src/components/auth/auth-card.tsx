export function AuthCard({
  title,
  description,
  children,
  footer,
  wide,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "w-full max-w-[480px]" : "w-full max-w-[400px]"}>
      <h1 className="text-[28px] font-medium leading-8">{title}</h1>
      {description ? <p className="mt-2 text-sm text-fg-2">{description}</p> : null}
      <div className="mt-8">{children}</div>
      {footer ? <div className="mt-8 border-t border-hairline pt-6 text-[13px] text-fg-2">{footer}</div> : null}
    </div>
  );
}
