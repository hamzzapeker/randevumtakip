
CREATE TABLE business (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    timezone VARCHAR(100) NOT NULL DEFAULT 'Europe/Istanbul',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_business_name
        CHECK (length(trim(name)) > 0),

    CONSTRAINT chk_business_slug
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),

    CONSTRAINT chk_business_status
        CHECK (status IN ('ACTIVE', 'SUSPENDED'))
);

CREATE TABLE app_user (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(320) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    platform_role VARCHAR(30),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_app_user_email
        CHECK (length(trim(email)) > 0),

    CONSTRAINT chk_app_user_full_name
        CHECK (length(trim(full_name)) > 0),

    CONSTRAINT chk_app_user_platform_role
        CHECK (
            platform_role IS NULL
            OR platform_role = 'PLATFORM_ADMIN'
        )
);

CREATE UNIQUE INDEX uq_app_user_email_lower
    ON app_user (lower(email));

CREATE TABLE business_membership (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL,
    user_id UUID NOT NULL,
    role VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_membership_business
        FOREIGN KEY (business_id)
        REFERENCES business (id),

    CONSTRAINT fk_membership_user
        FOREIGN KEY (user_id)
        REFERENCES app_user (id),

    CONSTRAINT uq_membership_business_user
        UNIQUE (business_id, user_id),

    CONSTRAINT uq_membership_business_id
        UNIQUE (business_id, id),

    CONSTRAINT chk_membership_role
        CHECK (role IN ('OWNER', 'MANAGER', 'STAFF')),

    CONSTRAINT chk_membership_status
        CHECK (status IN ('ACTIVE', 'DISABLED'))
);

CREATE INDEX idx_membership_user_id
    ON business_membership (user_id);
