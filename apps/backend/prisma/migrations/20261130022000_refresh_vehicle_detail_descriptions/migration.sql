-- Refresh only the descriptions that still match the previous public copy.
UPDATE "Vehicle" AS vehicle
SET
  "description" = copy.new_description,
  "updatedAt" = CURRENT_TIMESTAMP
FROM (
  VALUES
    ('vinfat-lux-a2-0', 'Phục vụ du lịch, công tác, sân bay.', 'Sedan 4 chỗ cho những chuyến đi riêng cần sự kín đáo và lịch sự.'),
    ('santafe', 'Phục vụ du lịch, công tác, sân bay.', 'SUV 7 chỗ cho gia đình đi chơi, thăm người thân hoặc đón, tiễn sân bay.'),
    ('huyndai-solati', 'Phù hợp đoàn khách, sự kiện, du lịch.', 'Minibus 16 chỗ cho nhóm muốn đi chung trong các chuyến du lịch và đi tỉnh.'),
    ('huyndai-county', 'Phù hợp lễ hội, hành hương, tuyến dài.', 'Xe 29 chỗ phục vụ đón khách theo nhóm cho các chuyến cưới hỏi và hành hương.'),
    ('thaco-evergreen', 'Phù hợp lễ hội, hành hương, tuyến dài.', 'Xe 35 chỗ dành cho đoàn công ty, hội nhóm và khách dự sự kiện.'),
    ('huyndai-universe', 'Xe 45 chỗ sạch sẽ, phù hợp đi du lịch', 'Xe 45 chỗ cho đoàn đông đi liên tỉnh hoặc đưa đón theo lịch sự kiện.')
) AS copy(slug, old_description, new_description)
WHERE vehicle."slug" = copy.slug
  AND COALESCE(NULLIF(vehicle."description", ''), vehicle."shortDescription") = copy.old_description;
