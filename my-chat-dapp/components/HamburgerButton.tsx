'use client';

interface HamburgerButtonProps {
  isOpen: boolean;
  onClick: () => void;
  className?: string;
}

const HamburgerButton = ({ isOpen, onClick, className = '' }: HamburgerButtonProps) => {
  return (
    <button
      onClick={onClick}
      className={`z-50 flex flex-col justify-around w-6 h-6 bg-transparent border-none cursor-pointer p-0 focus:outline-none ${className}`}
      aria-label={isOpen ? "Close menu" : "Open menu"}
    >
      <div
        className={`w-6 h-0.5 bg-white rounded-md transition-transform duration-300 ease-in-out ${
          isOpen ? 'transform rotate-45 translate-y-2' : ''
        }`}
      />
      <div
        className={`w-6 h-0.5 bg-white rounded-md transition-opacity duration-300 ease-in-out ${
          isOpen ? 'opacity-0' : 'opacity-100'
        }`}
      />
      <div
        className={`w-6 h-0.5 bg-white rounded-md transition-transform duration-300 ease-in-out ${
          isOpen ? 'transform -rotate-45 -translate-y-2' : ''
        }`}
      />
    </button>
  );
};

export default HamburgerButton;