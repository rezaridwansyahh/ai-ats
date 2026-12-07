import { Link } from "react-router-dom"

export default function LangLink({ to, code, className, children, ...props }) {
  return (
    <Link to={to} onClick={() => localStorage.setItem("lang", code)} className={className} {...props}>
      {children}
    </Link>
  )
}