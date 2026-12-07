import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "tracking_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"code" varchar NOT NULL
  );
  
  CREATE TABLE "tracking" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "tracking_tags" ADD CONSTRAINT "tracking_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."tracking"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "tracking_tags_order_idx" ON "tracking_tags" USING btree ("_order");
  CREATE INDEX "tracking_tags_parent_id_idx" ON "tracking_tags" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "tracking_tags" CASCADE;
  DROP TABLE "tracking" CASCADE;`)
}
