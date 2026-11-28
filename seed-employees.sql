DELETE FROM users WHERE role = 'employee';
DELETE FROM employees;

INSERT INTO employees (legajo, first_name, last_name, position, area, phone, location, active, created_at, updated_at) VALUES
('001', 'Juan', 'Pérez', 'Chofer', 'Transporte', '1145678901', 'Buenos Aires', 1, datetime('now'), datetime('now')),
('002', 'María', 'Gómez', 'Administración', 'Oficina', '1145678902', 'Buenos Aires', 1, datetime('now'), datetime('now')),
('003', 'Carlos', 'Fernández', 'Chofer', 'Transporte', '1145678903', 'Buenos Aires', 1, datetime('now'), datetime('now')),
('004', 'Lucía', 'Rodríguez', 'Mecánica', 'Taller', '1145678904', 'Buenos Aires', 1, datetime('now'), datetime('now')),
('005', 'Pedro', 'López', 'Logística', 'Depósito', '1145678905', 'Buenos Aires', 1, datetime('now'), datetime('now')),
('006', 'Sofía', 'Martínez', 'Venta', 'Comercial', '2234567890', 'Mar del Plata', 1, datetime('now'), datetime('now')),
('007', 'Diego', 'Sánchez', 'Almacén', 'Depósito', '2234567891', 'Mar del Plata', 1, datetime('now'), datetime('now')),
('008', 'Valentina', 'Díaz', 'Chofer', 'Transporte', '2234567892', 'Mar del Plata', 1, datetime('now'), datetime('now')),
('009', 'Mariano', 'García', 'Administración', 'Oficina', '2234567893', 'Mar del Plata', 1, datetime('now'), datetime('now')),
('010', 'Lucía', 'Ramírez', 'Chofer', 'Transporte', '2234567894', 'Mar del Plata', 1, datetime('now'), datetime('now'));

INSERT INTO users (employee_id, username, password, role, failed_attempts, created_at) VALUES
(1, '001', '123456', 'employee', 0, datetime('now')),
(2, '002', '123456', 'employee', 0, datetime('now')),
(3, '003', '123456', 'employee', 0, datetime('now')),
(4, '004', '123456', 'employee', 0, datetime('now')),
(5, '005', '123456', 'employee', 0, datetime('now')),
(6, '006', '123456', 'employee', 0, datetime('now')),
(7, '007', '123456', 'employee', 0, datetime('now')),
(8, '008', '123456', 'employee', 0, datetime('now')),
(9, '009', '123456', 'employee', 0, datetime('now')),
(10, '010', '123456', 'employee', 0, datetime('now'));
