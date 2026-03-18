-- AlterTable
CREATE SEQUENCE ticket_ticketnumber_seq;
ALTER TABLE "Ticket" ALTER COLUMN "ticketNumber" SET DEFAULT nextval('ticket_ticketnumber_seq');
ALTER SEQUENCE ticket_ticketnumber_seq OWNED BY "Ticket"."ticketNumber";
