-- EcoVision AI – Seed Data
-- Recycling centers across major Indian cities

INSERT INTO recycling_centers (name, address, latitude, longitude, city, state, country, pincode, accepted_categories, center_type, phone, opening_hours, rating, is_verified, is_active) VALUES

-- Mumbai
('Mumbai Recycling Hub', 'Near Dharavi, Sion-Bandra Link Rd, Dharavi, Mumbai', 19.0490, 72.8478, 'Mumbai', 'Maharashtra', 'India', '400017', '["plastic_bottle","paper","cardboard","glass","metal","can"]', 'recycling', '+91-22-2401-0000', '{"monday":"9am-6pm","tuesday":"9am-6pm","wednesday":"9am-6pm","thursday":"9am-6pm","friday":"9am-6pm","saturday":"9am-2pm"}', 4.2, true, true),
('BrihanMumbai E-Waste Center', 'Kurla Complex, LBS Road, Kurla West, Mumbai', 19.0696, 72.8792, 'Mumbai', 'Maharashtra', 'India', '400070', '["e_waste","battery","electronic_component"]', 'e-waste', '+91-22-2656-7890', '{"monday":"10am-5pm","tuesday":"10am-5pm","wednesday":"10am-5pm","thursday":"10am-5pm","friday":"10am-5pm"}', 4.0, true, true),
('Scrap Valley Mumbai', 'Aarey Colony Rd, Goregaon East, Mumbai', 19.1624, 72.8743, 'Mumbai', 'Maharashtra', 'India', '400063', '["metal","glass","paper","plastic_bottle","can","bottle_cap"]', 'scrap', '+91-9876543210', '{"monday":"8am-7pm","tuesday":"8am-7pm","wednesday":"8am-7pm","thursday":"8am-7pm","friday":"8am-7pm","saturday":"8am-5pm","sunday":"9am-1pm"}', 3.8, true, true),

-- Delhi
('Delhi Waste Management Centre', 'Near ITO, Vikas Marg, New Delhi', 28.6280, 77.2420, 'Delhi', 'Delhi', 'India', '110002', '["plastic_bottle","paper","cardboard","glass","metal","clothes","can"]', 'government', '+91-11-2337-0000', '{"monday":"9am-5pm","tuesday":"9am-5pm","wednesday":"9am-5pm","thursday":"9am-5pm","friday":"9am-5pm"}', 3.5, true, true),
('Delhi E-Waste Recyclers', 'Okhla Industrial Area Phase 2, New Delhi', 28.5503, 77.2710, 'Delhi', 'Delhi', 'India', '110020', '["e_waste","battery","electronic_component","medicine_waste"]', 'e-waste', '+91-11-4567-8901', '{"monday":"9am-6pm","tuesday":"9am-6pm","wednesday":"9am-6pm","thursday":"9am-6pm","friday":"9am-6pm","saturday":"9am-3pm"}', 4.3, true, true),
('Green Earth Delhi Scrap', 'Mayur Vihar Phase 1, Near Metro Station, Delhi', 28.6087, 77.3035, 'Delhi', 'Delhi', 'India', '110091', '["metal","paper","cardboard","plastic_bottle","glass"]', 'scrap', '+91-9988776655', '{"monday":"8am-8pm","tuesday":"8am-8pm","wednesday":"8am-8pm","thursday":"8am-8pm","friday":"8am-8pm","saturday":"8am-6pm","sunday":"9am-2pm"}', 4.1, false, true),

-- Bangalore
('BBMP Recycling Centre', 'Koramangala 1st Block, 80 Feet Road, Bengaluru', 12.9380, 77.6220, 'Bangalore', 'Karnataka', 'India', '560034', '["plastic_bottle","paper","cardboard","glass","metal","food_waste","organic_waste"]', 'government', '+91-80-2222-1111', '{"monday":"8am-8pm","tuesday":"8am-8pm","wednesday":"8am-8pm","thursday":"8am-8pm","friday":"8am-8pm","saturday":"8am-8pm","sunday":"8am-8pm"}', 4.5, true, true),
('Earth Sense E-Waste', 'Rajajinagar 4th Block, Bangalore', 12.9908, 77.5508, 'Bangalore', 'Karnataka', 'India', '560010', '["e_waste","battery","electronic_component","mobile_phone"]', 'e-waste', '+91-80-4321-0987', '{"monday":"10am-6pm","tuesday":"10am-6pm","wednesday":"10am-6pm","thursday":"10am-6pm","friday":"10am-6pm","saturday":"10am-4pm"}', 4.4, true, true),
('Kabadiwala.com Hub - Bangalore', 'HSR Layout Sector 7, Bangalore', 12.9116, 77.6474, 'Bangalore', 'Karnataka', 'India', '560102', '["paper","cardboard","metal","plastic_bottle","clothes","glass"]', 'scrap', '+91-80-4545-1212', '{"monday":"9am-7pm","tuesday":"9am-7pm","wednesday":"9am-7pm","thursday":"9am-7pm","friday":"9am-7pm","saturday":"9am-6pm"}', 4.6, true, true),

-- Chennai
('Greater Chennai Corporation Waste', 'Anna Nagar, Chennai', 13.0850, 80.2101, 'Chennai', 'Tamil Nadu', 'India', '600040', '["plastic_bottle","paper","food_waste","organic_waste","metal"]', 'government', '+91-44-2821-5555', '{"monday":"7am-7pm","tuesday":"7am-7pm","wednesday":"7am-7pm","thursday":"7am-7pm","friday":"7am-7pm","saturday":"7am-7pm","sunday":"7am-7pm"}', 3.9, true, true),
('Chennai E-Waste Solutions', 'Guindy Industrial Estate, Chennai', 13.0122, 80.2089, 'Chennai', 'Tamil Nadu', 'India', '600032', '["e_waste","battery","electronic_component"]', 'e-waste', '+91-44-4567-2345', '{"monday":"9am-5pm","tuesday":"9am-5pm","wednesday":"9am-5pm","thursday":"9am-5pm","friday":"9am-5pm"}', 4.1, true, true),

-- Hyderabad
('GHMC Green Hub Hyderabad', 'Jubilee Hills Rd 10, Hyderabad', 17.4310, 78.4070, 'Hyderabad', 'Telangana', 'India', '500033', '["plastic_bottle","paper","cardboard","metal","glass","organic_waste"]', 'government', '+91-40-2222-3333', '{"monday":"8am-6pm","tuesday":"8am-6pm","wednesday":"8am-6pm","thursday":"8am-6pm","friday":"8am-6pm","saturday":"8am-4pm"}', 4.0, true, true),
('Attero E-Waste Hyderabad', 'Secunderabad, Near Parade Grounds, Hyderabad', 17.4440, 78.5013, 'Hyderabad', 'Telangana', 'India', '500003', '["e_waste","battery","electronic_component","medicine_waste"]', 'e-waste', '+91-40-3344-5566', '{"monday":"9am-6pm","tuesday":"9am-6pm","wednesday":"9am-6pm","thursday":"9am-6pm","friday":"9am-6pm","saturday":"10am-4pm"}', 4.3, true, true),

-- Pune
('PMC Recycle Pune', 'Aundh ITI, Pune', 18.5590, 73.8070, 'Pune', 'Maharashtra', 'India', '411007', '["plastic_bottle","paper","metal","glass","can","cardboard"]', 'government', '+91-20-2512-3456', '{"monday":"9am-5pm","tuesday":"9am-5pm","wednesday":"9am-5pm","thursday":"9am-5pm","friday":"9am-5pm","saturday":"9am-2pm"}', 3.7, true, true),
('Karo Sambhav Pune', 'Baner Rd, Near Orchid Hotel, Pune', 18.5601, 73.7884, 'Pune', 'Maharashtra', 'India', '411045', '["e_waste","battery","mobile_phone","electronic_component"]', 'e-waste', '+91-20-4141-4141', '{"monday":"9am-6pm","tuesday":"9am-6pm","wednesday":"9am-6pm","thursday":"9am-6pm","friday":"9am-6pm"}', 4.4, true, true),

-- Ahmedabad
('AMC Dry Waste Center', 'Bopal Circle, S.G. Highway, Ahmedabad', 23.0430, 72.4710, 'Ahmedabad', 'Gujarat', 'India', '380058', '["plastic_bottle","paper","cardboard","metal","glass","can","tetrapack"]', 'government', '+91-79-2565-0000', '{"monday":"7am-7pm","tuesday":"7am-7pm","wednesday":"7am-7pm","thursday":"7am-7pm","friday":"7am-7pm","saturday":"7am-7pm","sunday":"7am-7pm"}', 4.0, true, true),
('Green Ahmedabad E-Waste', 'GIDC Vatwa, Phase 4, Ahmedabad', 22.9760, 72.6380, 'Ahmedabad', 'Gujarat', 'India', '382445', '["e_waste","battery","electronic_component","plastic_bag","styrofoam"]', 'e-waste', '+91-79-4545-6767', '{"monday":"9am-6pm","tuesday":"9am-6pm","wednesday":"9am-6pm","thursday":"9am-6pm","friday":"9am-6pm","saturday":"9am-2pm"}', 4.2, true, true),
('Surat Textile Waste Center', 'Udhna, Ring Road, Surat', 21.1670, 72.8460, 'Surat', 'Gujarat', 'India', '394210', '["clothes","rubber","plastic_bag"]', 'recycling', '+91-261-234-5678', '{"monday":"8am-6pm","tuesday":"8am-6pm","wednesday":"8am-6pm","thursday":"8am-6pm","friday":"8am-6pm","saturday":"8am-4pm"}', 3.9, true, true),

-- Jaipur
('JMC Green Jaipur', 'Malviya Nagar, Near Post Office, Jaipur', 26.8600, 75.8000, 'Jaipur', 'Rajasthan', 'India', '302017', '["plastic_bottle","paper","glass","metal","organic_waste"]', 'government', '+91-141-222-0000', '{"monday":"9am-5pm","tuesday":"9am-5pm","wednesday":"9am-5pm","thursday":"9am-5pm","friday":"9am-5pm"}', 3.6, true, true),

-- Kolkata
('KMC Recycling Point', 'Salt Lake Sector V, Kolkata', 22.5710, 88.4332, 'Kolkata', 'West Bengal', 'India', '700091', '["plastic_bottle","paper","cardboard","metal","glass","clothes"]', 'government', '+91-33-2334-0000', '{"monday":"8am-6pm","tuesday":"8am-6pm","wednesday":"8am-6pm","thursday":"8am-6pm","friday":"8am-6pm","saturday":"8am-3pm"}', 3.8, true, true),
('Kolkata E-Recycle Hub', 'Kasba Industrial Area, Kolkata', 22.5180, 88.3820, 'Kolkata', 'West Bengal', 'India', '700107', '["e_waste","battery","electronic_component","medicine_waste"]', 'e-waste', '+91-33-4455-6677', '{"monday":"9am-5pm","tuesday":"9am-5pm","wednesday":"9am-5pm","thursday":"9am-5pm","friday":"9am-5pm"}', 4.1, true, true);

-- Default admin user (password: Admin@123! - CHANGE IN PRODUCTION)
INSERT INTO users (email, username, full_name, hashed_password, role, is_active, is_verified, city, state, country)
VALUES (
    'admin@ecovision.ai',
    'admin',
    'EcoVision Admin',
    '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',  -- change this
    'admin',
    TRUE,
    TRUE,
    'Ahmedabad',
    'Gujarat',
    'India'
) ON CONFLICT DO NOTHING;
