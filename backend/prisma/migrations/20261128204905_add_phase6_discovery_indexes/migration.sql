-- CreateIndex
CREATE INDEX "Club_country_city_idx" ON "Club"("country", "city");

-- CreateIndex
CREATE INDEX "Club_status_idx" ON "Club"("status");

-- CreateIndex
CREATE INDEX "Event_country_city_idx" ON "Event"("country", "city");

-- CreateIndex
CREATE INDEX "Profile_country_city_idx" ON "Profile"("country", "city");

-- CreateIndex
CREATE INDEX "Profile_status_idx" ON "Profile"("status");
