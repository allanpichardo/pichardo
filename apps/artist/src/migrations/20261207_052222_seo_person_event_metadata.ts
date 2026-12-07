import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_events_person_role" AS ENUM('performer', 'organizer', 'both');
  CREATE TYPE "public"."enum_events_attendance_mode" AS ENUM('inPerson', 'online', 'mixed');
  CREATE TYPE "public"."enum__events_v_version_person_role" AS ENUM('performer', 'organizer', 'both');
  CREATE TYPE "public"."enum__events_v_version_attendance_mode" AS ENUM('inPerson', 'online', 'mixed');
  CREATE TABLE "info_alternate_names" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL
  );
  
  CREATE TABLE "info_job_titles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL
  );
  
  CREATE TABLE "info_alumni_of" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"url" varchar
  );
  
  CREATE TABLE "info_member_of" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"url" varchar
  );
  
  CREATE TABLE "info_knows_about" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"topic" varchar NOT NULL
  );
  
  ALTER TABLE "events" ADD COLUMN "person_role" "enum_events_person_role" DEFAULT 'performer';
  ALTER TABLE "events" ADD COLUMN "attendance_mode" "enum_events_attendance_mode";
  ALTER TABLE "_events_v" ADD COLUMN "version_person_role" "enum__events_v_version_person_role" DEFAULT 'performer';
  ALTER TABLE "_events_v" ADD COLUMN "version_attendance_mode" "enum__events_v_version_attendance_mode";
  ALTER TABLE "info" ADD COLUMN "home_location_city" varchar;
  ALTER TABLE "info" ADD COLUMN "home_location_region" varchar;
  ALTER TABLE "info" ADD COLUMN "home_location_country" varchar;
  ALTER TABLE "info_alternate_names" ADD CONSTRAINT "info_alternate_names_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "info_job_titles" ADD CONSTRAINT "info_job_titles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "info_alumni_of" ADD CONSTRAINT "info_alumni_of_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "info_member_of" ADD CONSTRAINT "info_member_of_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "info_knows_about" ADD CONSTRAINT "info_knows_about_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "info_alternate_names_order_idx" ON "info_alternate_names" USING btree ("_order");
  CREATE INDEX "info_alternate_names_parent_id_idx" ON "info_alternate_names" USING btree ("_parent_id");
  CREATE INDEX "info_job_titles_order_idx" ON "info_job_titles" USING btree ("_order");
  CREATE INDEX "info_job_titles_parent_id_idx" ON "info_job_titles" USING btree ("_parent_id");
  CREATE INDEX "info_alumni_of_order_idx" ON "info_alumni_of" USING btree ("_order");
  CREATE INDEX "info_alumni_of_parent_id_idx" ON "info_alumni_of" USING btree ("_parent_id");
  CREATE INDEX "info_member_of_order_idx" ON "info_member_of" USING btree ("_order");
  CREATE INDEX "info_member_of_parent_id_idx" ON "info_member_of" USING btree ("_parent_id");
  CREATE INDEX "info_knows_about_order_idx" ON "info_knows_about" USING btree ("_order");
  CREATE INDEX "info_knows_about_parent_id_idx" ON "info_knows_about" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "info_alternate_names" CASCADE;
  DROP TABLE "info_job_titles" CASCADE;
  DROP TABLE "info_alumni_of" CASCADE;
  DROP TABLE "info_member_of" CASCADE;
  DROP TABLE "info_knows_about" CASCADE;
  ALTER TABLE "events" DROP COLUMN "person_role";
  ALTER TABLE "events" DROP COLUMN "attendance_mode";
  ALTER TABLE "_events_v" DROP COLUMN "version_person_role";
  ALTER TABLE "_events_v" DROP COLUMN "version_attendance_mode";
  ALTER TABLE "info" DROP COLUMN "home_location_city";
  ALTER TABLE "info" DROP COLUMN "home_location_region";
  ALTER TABLE "info" DROP COLUMN "home_location_country";
  DROP TYPE "public"."enum_events_person_role";
  DROP TYPE "public"."enum_events_attendance_mode";
  DROP TYPE "public"."enum__events_v_version_person_role";
  DROP TYPE "public"."enum__events_v_version_attendance_mode";`)
}
