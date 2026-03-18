import "dotenv/config";
import { prisma } from "./prisma.js";

const users = [
  {
    id: "2cc45f45-7b71-4979-bb2a-b8dc8eb0c02c",
    name: "Петров П.П.",
    email: "petrov@org.local",
    role: "USER",
    createdAt: new Date("2026-02-01T20:16:51.098"),
    isActive: true,
    passwordHash: "$2b$10$MWGLp.a9XFQCo6nuZBsVA.QksmKzmZTGJGfRcM///rW4av1.9z8AC"
  },
  {
    id: "4726dd0b-a690-4867-b715-1bfe1270f6b0",
    name: "Сидоров С.С.",
    email: "sidorov@org.local",
    role: "AGENT",
    createdAt: new Date("2026-02-01T20:16:51.098"),
    isActive: true,
    passwordHash: "$2b$10$XQrGSdmdMqHZxYX74izT4OqUp3uISwsJhfr4cZdxuJt4imU7bRc9e"
  },
  {
    id: "6ffe10b2-0ef4-4607-bbb1-56e845ee0f20",
    name: "Иванов И.И.",
    email: "ivanov@org.local",
    role: "USER",
    createdAt: new Date("2026-02-01T20:16:51.098"),
    isActive: true,
    passwordHash: "$2b$10$Br3E.Nfx.ub7VBk23fRCPuXK3ag2kPZ0seQYxOv5446LIyQOEeDN."
  },
  {
    id: "e749d371-4750-42ca-8ca5-36fbe68b9039",
    name: "Сидорова С.Т.",
    email: "sidorova@org.local",
    role: "ADMIN",
    createdAt: new Date("2026-02-01T20:44:01.909"),
    isActive: true,
    passwordHash: "$2b$10$DcUcO7bhUEOCTmglCnGsfelSgkM3dDnGwDXVyX9HXxVsj9NaslyFi"
  }
];

const tickets = [
  {
    id: "6731e242-29e5-45cf-b9a8-6d36a11a4061",
    ticketNumber: 1,
    title: "Нет доступа к сетевой папке",
    description: "Ошибка доступа при открытии \\\\server\\\\docs. Раньше работало.",
    category: "Сеть",
    priority: "Высокий",
    status: "WAITING",
    location: "Каб. 105",
    assetTag: "NET-SHARE",
    createdAt: new Date("2026-02-01T20:16:51.130"),
    updatedAt: new Date("2026-02-01T20:16:51.131"),
    closedAt: null,
    requesterId: "2cc45f45-7b71-4979-bb2a-b8dc8eb0c02c",
    assigneeId: "4726dd0b-a690-4867-b715-1bfe1270f6b0"
  },
  {
    id: "bc0c02b1-b143-44b6-9f68-663823b40ea8",
    ticketNumber: 2,
    title: "Принтер печатает с полосами",
    description: "Полосы по всей странице. Картридж меняли месяц назад.",
    category: "Принтер",
    priority: "Средний",
    status: "IN_PROGRESS",
    location: "Каб. 105",
    assetTag: "PRN-05",
    createdAt: new Date("2026-02-01T20:16:51.131"),
    updatedAt: new Date("2026-02-01T20:16:51.131"),
    closedAt: null,
    requesterId: "2cc45f45-7b71-4979-bb2a-b8dc8eb0c02c",
    assigneeId: "4726dd0b-a690-4867-b715-1bfe1270f6b0"
  },
  {
    id: "d3a936fa-49db-4c32-a3ce-7b2eabe4a7d2",
    ticketNumber: 3,
    title: "Не включается ПК в кабинете 203",
    description: "При нажатии кнопки питания нет реакции. Возможно, блок питания.",
    category: "ПК",
    priority: "Высокий",
    status: "CLOSED",
    location: "Каб. 203",
    assetTag: "ПК-102",
    createdAt: new Date("2026-02-01T20:16:51.132"),
    updatedAt: new Date("2026-02-01T22:02:01.371"),
    closedAt: new Date("2026-02-05T22:02:01.368"),
    requesterId: "6ffe10b2-0ef4-4607-bbb1-56e845ee0f20",
    assigneeId: "4726dd0b-a690-4867-b715-1bfe1270f6b0"
  },
  {
    id: "15827acc-e74a-4e48-bc92-786854a04e62",
    ticketNumber: 4,
    title: "Не работаешь мышь",
    description: "Не работает мышь",
    category: "ПК",
    priority: "Высокий",
    status: "IN_PROGRESS",
    location: "Каб. 203",
    assetTag: "ПК-102",
    createdAt: new Date("2026-02-01T20:51:56.170"),
    updatedAt: new Date("2026-02-01T22:02:17.005"),
    closedAt: null,
    requesterId: "6ffe10b2-0ef4-4607-bbb1-56e845ee0f20",
    assigneeId: "4726dd0b-a690-4867-b715-1bfe1270f6b0"
  },
  {
    id: "c5f135c2-a9da-4aee-b7c0-8451f58c4998",
    ticketNumber: 5,
    title: "Не работает проектор",
    description: "Не работает проектор",
    category: "Другое",
    priority: "Средний",
    status: "WAITING",
    location: "Каб. 203",
    assetTag: "ПК-102",
    createdAt: new Date("2026-02-01T20:57:07.397"),
    updatedAt: new Date("2026-02-01T22:02:23.848"),
    closedAt: null,
    requesterId: "6ffe10b2-0ef4-4607-bbb1-56e845ee0f20",
    assigneeId: null
  },
  {
    id: "7b6b72ae-df67-4e11-85d5-7949c8d1eb7a",
    ticketNumber: 6,
    title: "Не работает принтер",
    description: "Не работает принтер",
    category: "Принтер",
    priority: "Высокий",
    status: "IN_PROGRESS",
    location: "Каб. 25",
    assetTag: "ПК-102",
    createdAt: new Date("2026-02-01T20:58:42.339"),
    updatedAt: new Date("2026-02-01T22:39:28.546"),
    closedAt: null,
    requesterId: "6ffe10b2-0ef4-4607-bbb1-56e845ee0f20",
    assigneeId: "4726dd0b-a690-4867-b715-1bfe1270f6b0"
  },
  {
    id: "3343fac3-a7a4-4c50-a025-1119f0b4b227",
    ticketNumber: 7,
    title: "Не работает ПК",
    description: "Не работает ПК",
    category: "ПК",
    priority: "Средний",
    status: "NEW",
    location: "Каб. 203",
    assetTag: "ПК-111",
    createdAt: new Date("2026-02-01T22:55:30.575"),
    updatedAt: new Date("2026-02-01T22:55:30.575"),
    closedAt: null,
    requesterId: "2cc45f45-7b71-4979-bb2a-b8dc8eb0c02c",
    assigneeId: null
  },
  {
    id: "3e869488-bf90-4be2-8c4d-91ed5ae0b4fd",
    ticketNumber: 8,
    title: "Не работает кофеварка",
    description: "Не варит кофе",
    category: "Другое",
    priority: "Высокий",
    status: "IN_PROGRESS",
    location: "Каб. 101",
    assetTag: "КВ-001",
    createdAt: new Date("2026-02-01T23:09:39.981"),
    updatedAt: new Date("2026-02-02T06:22:15.683"),
    closedAt: null,
    requesterId: "6ffe10b2-0ef4-4607-bbb1-56e845ee0f20",
    assigneeId: "e749d371-4750-42ca-8ca5-36fbe68b9039"
  },
  {
    id: "1340e2d9-1c6f-4296-b0ee-f262ef0c4a50",
    ticketNumber: 9,
    title: "Сканер",
    description: "На принтере не работает сканер",
    category: "Принтер",
    priority: "Средний",
    status: "NEW",
    location: "Каб. 201",
    assetTag: "СК-001",
    createdAt: new Date("2026-02-01T23:12:12.168"),
    updatedAt: new Date("2026-02-01T23:12:12.168"),
    closedAt: null,
    requesterId: "2cc45f45-7b71-4979-bb2a-b8dc8eb0c02c",
    assigneeId: null
  },
  {
    id: "9130743c-066e-44c7-afae-6dc8d088a5ec",
    ticketNumber: 10,
    title: "Не работает интеренет",
    description: "Не работает интерент",
    category: "Сеть",
    priority: "Низкий",
    status: "IN_PROGRESS",
    location: "Каб. 101",
    assetTag: "ПК-001",
    createdAt: new Date("2026-02-01T23:21:33.303"),
    updatedAt: new Date("2026-03-04T14:12:06.724"),
    closedAt: null,
    requesterId: "6ffe10b2-0ef4-4607-bbb1-56e845ee0f20",
    assigneeId: "4726dd0b-a690-4867-b715-1bfe1270f6b0"
  },
  {
    id: "2307eb25-c2c5-4393-ac04-7c2813db355c",
    ticketNumber: 11,
    title: "Не работает ноутбук",
    description: "Перестал включаться ноутбук",
    category: "ПК",
    priority: "Средний",
    status: "CLOSED",
    location: "Каб. 101",
    assetTag: "ПК-002",
    createdAt: new Date("2026-03-04T14:13:24.879"),
    updatedAt: new Date("2026-03-04T15:53:53.151"),
    closedAt: new Date("2026-03-04T15:53:53.148"),
    requesterId: "6ffe10b2-0ef4-4607-bbb1-56e845ee0f20",
    assigneeId: "4726dd0b-a690-4867-b715-1bfe1270f6b0"
  },
  {
    id: "eb621840-6184-459a-b66e-5eea8e79b7fb",
    ticketNumber: 12,
    title: "Не работает принтер",
    description: "Перестал включаться",
    category: "ПК",
    priority: "Высокий",
    status: "NEW",
    location: "Каб. 101",
    assetTag: "ПК-101",
    createdAt: new Date("2026-03-04T15:53:17.609"),
    updatedAt: new Date("2026-03-04T15:53:17.609"),
    closedAt: null,
    requesterId: "2cc45f45-7b71-4979-bb2a-b8dc8eb0c02c",
    assigneeId: null
  }
];

const comments = [
  {
    id: "2418e42d-2dc6-4f2e-8f98-5be3c1abca3b",
    text: "Попробуйте перезагрузить",
    createdAt: new Date("2026-02-01T22:05:56.150"),
    ticketId: "7b6b72ae-df67-4e11-85d5-7949c8d1eb7a",
    authorId: "4726dd0b-a690-4867-b715-1bfe1270f6b0"
  },
  {
    id: "7ea0b1ff-c314-44bd-971c-e592573746c5",
    text: "Перезагрузил, не помогает",
    createdAt: new Date("2026-02-01T22:21:17.382"),
    ticketId: "7b6b72ae-df67-4e11-85d5-7949c8d1eb7a",
    authorId: "6ffe10b2-0ef4-4607-bbb1-56e845ee0f20"
  }
];

async function resetTicketSequence() {
  const maxTicketNumber = tickets.reduce((max, ticket) => {
    return ticket.ticketNumber > max ? ticket.ticketNumber : max;
  }, 0);

  await prisma.$executeRawUnsafe(`
    SELECT setval(
      pg_get_serial_sequence('"Ticket"', 'ticketNumber'),
      ${maxTicketNumber},
      true
    );
  `);
}

async function main() {
  console.log("Seed: start");

  await prisma.comment.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.user.deleteMany();

  await prisma.user.createMany({
    data: users
  });

  for (const ticket of tickets) {
    await prisma.ticket.create({
      data: ticket
    });
  }

  await prisma.comment.createMany({
    data: comments
  });

  await resetTicketSequence();

  console.log("Seed: OK");
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (e) => {
    console.error("Seed error:", e);
    await prisma.$disconnect();
    process.exit(1);
  });