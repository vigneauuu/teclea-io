import type {Metadata} from 'next';
export const metadata:Metadata={title:'Teclea.io · Encuentra tu ritmo',description:'Aprende mecanografía, practica por niveles y compite en duelos 1v1.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="es"><body>{children}</body></html>;}
