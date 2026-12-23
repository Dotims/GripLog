ALTER TABLE "user" ADD COLUMN "handle" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_handle_unique" UNIQUE("handle");--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_handle_lowercase" CHECK ("user"."handle" = lower("user"."handle"));--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_public_needs_handle" CHECK (not "user"."is_public" or "user"."handle" is not null);