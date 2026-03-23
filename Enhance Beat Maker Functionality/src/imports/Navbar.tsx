interface NavbarProps {
  onLoginClick?: () => void;
  onSignUpClick?: () => void;
  onPrivacyClick?: () => void;
  user?: { email?: string; user_metadata?: { name?: string } } | null;
  onLogout?: () => void;
}

function NavbarActions({
  onLoginClick,
  onSignUpClick,
  onPrivacyClick,
  user,
  onLogout,
}: NavbarProps) {
  if (user) {
    const displayName = user.user_metadata?.name || user.email?.split('@')[0] || 'User';
    return (
      <div className="content-stretch flex gap-[8px] items-center justify-end relative shrink-0" data-name="Navbar Actions">
        {onPrivacyClick && (
          <button
            type="button"
            onClick={onPrivacyClick}
            className="px-2 py-1 text-[13px] text-[#71717a] hover:text-[#a1a1aa] transition-colors cursor-pointer"
          >
            Privacy
          </button>
        )}
        <span className="text-[#a1a1aa] text-sm font-medium">
          👋 {displayName}
        </span>
        <button
          onClick={onLogout}
          className="content-stretch flex gap-[4px] items-center justify-center p-[8px] relative rounded-[8px] shrink-0 border border-[#3f3f47] hover:border-[#52525b] transition-colors cursor-pointer"
        >
          <p className="font-['Geist:Medium',sans-serif] font-medium leading-[normal] relative shrink-0 text-[#a1a1aa] text-[14px]">Log Out</p>
        </button>
      </div>
    );
  }

  return (
    <div className="content-stretch flex gap-[8px] items-center justify-end relative shrink-0" data-name="Navbar Actions">
      {onPrivacyClick && (
        <button
          type="button"
          onClick={onPrivacyClick}
          className="px-2 py-1 text-[13px] text-[#71717a] hover:text-[#a1a1aa] transition-colors cursor-pointer"
        >
          Privacy
        </button>
      )}
      <button
        onClick={onSignUpClick}
        className="bg-[#8200db] content-stretch flex gap-[4px] items-center justify-center p-[8px] relative rounded-[8px] shrink-0 cursor-pointer hover:bg-[#9400f5] transition-colors"
        data-name="Button"
      >
        <div aria-hidden="true" className="absolute border border-[#ad46ff] border-solid inset-0 pointer-events-none rounded-[8px]" />
        <p className="font-['Geist:Medium',sans-serif] font-medium leading-[normal] relative shrink-0 text-[#f8fafc] text-[16px]">Sign Up</p>
      </button>
      <button
        onClick={onLoginClick}
        className="content-stretch flex gap-[8px] items-center justify-center p-[8px] relative shrink-0 cursor-pointer hover:bg-[#27272a] rounded-[8px] transition-colors"
        data-name="Button"
      >
        <p className="font-['Geist:Medium',sans-serif] font-medium leading-[normal] relative shrink-0 text-[#f1f5f9] text-[16px]">Log In</p>
      </button>
    </div>
  );
}

export default function Navbar({
  onLoginClick,
  onSignUpClick,
  onPrivacyClick,
  user,
  onLogout,
}: NavbarProps) {
  return (
    <div className="bg-[#18181b] relative size-full" data-name="Navbar">
      <div className="content-stretch flex items-center justify-end px-[40px] py-[24px] relative size-full">
        <NavbarActions
          onLoginClick={onLoginClick}
          onSignUpClick={onSignUpClick}
          onPrivacyClick={onPrivacyClick}
          user={user}
          onLogout={onLogout}
        />
        <div className="-translate-x-1/2 -translate-y-1/2 absolute bg-[#8200db] content-stretch flex items-center justify-center left-1/2 px-[16px] py-[4px] top-[calc(50%+1px)]" data-name="Logo Container">
          <p className="font-['Inter:Black_Italic',sans-serif] font-black italic leading-[normal] relative shrink-0 text-[#f8fafc] text-[36px]">Super Beats</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border-[#3f3f47] border-b border-solid inset-0 pointer-events-none" />
    </div>
  );
}
