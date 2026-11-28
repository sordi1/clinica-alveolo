import Link from "next/link";

const LINKS = [
  { href: "/", label: "Site" },
  { href: "/painel/", label: "Painel da clínica" },
  { href: "/whatsapp/", label: "WhatsApp com IA" },
];

export function DemoBar({ current }: { current: "/" | "/painel/" | "/whatsapp/" }) {
  return (
    <div className="demo-bar">
      <div className="container">
        <p>Projeto demonstrativo com clínica fictícia. Teste à vontade: os dados voltam ao original todo dia.</p>
        <nav aria-label="Partes da demonstração">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={l.href === current ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
