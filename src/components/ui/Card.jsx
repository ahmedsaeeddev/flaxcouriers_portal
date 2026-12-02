import React from "react";

export default function Card({ children, className = "", dark, style, onClick, ...props }) {
  return (
    <div
      onClick={onClick}
      style={style}
      className={`glass rounded-[20px] transition-all duration-300 hover:shadow-[0_2px_4px_rgba(10,35,66,0.05),0_16px_40px_-16px_rgba(10,35,66,0.18)] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
