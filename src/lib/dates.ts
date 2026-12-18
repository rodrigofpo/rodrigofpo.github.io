// As datas do Markdown são dias de calendário, armazenados à meia-noite UTC.
const calendar = { timeZone: 'UTC', day: '2-digit', year: 'numeric' } as const;
const formatters = {
  numeric: new Intl.DateTimeFormat('pt-BR', { ...calendar, month: '2-digit' }),
  short: new Intl.DateTimeFormat('pt-BR', { ...calendar, month: 'short' }),
  long: new Intl.DateTimeFormat('pt-BR', { ...calendar, month: 'long' }),
};

export type DateFormat = keyof typeof formatters;

export function formatPostDate(date: Date, format: DateFormat = 'long') {
  return formatters[format].format(date);
}
