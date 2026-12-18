export type Project = {
  title: string;
  description: string;
  tags: string[];
  href: string;
  status: string;
  icon: 'browser' | 'layers';
};

export const projects: Project[] = [
  {
    title: 'Este portfólio',
    description: 'Um espaço pessoal rápido e acessível, feito com Astro para reunir projetos, ideias e aprendizados.',
    tags: ['Astro', 'TypeScript', 'Design'],
    href: 'https://github.com/rodrigofpo/rodrigofpo.github.io',
    status: 'Em evolução',
    icon: 'browser',
  },
  {
    title: 'Próximo projeto',
    description: 'Um novo case está sendo preparado. Em breve, contexto, processo e resultados por aqui.',
    tags: ['Em breve'],
    href: '#contato',
    status: 'Em construção',
    icon: 'layers',
  },
];
