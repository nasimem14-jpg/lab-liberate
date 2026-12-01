
import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"Liberate AI Testing Lab",description:"Auditoría de producto web con 50 agentes especializados de inteligencia artificial."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body>{children}</body></html>}
