terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
  backend "s3" {
    bucket       = "example-terraform-state"
    key          = "production/orders-data.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = "ap-south-1"
  default_tags {
    tags = { environment = "production", owner = "orders-team", repository = "shop/infra" }
  }
}

variable "private_subnet_ids" {
  description = "Subnets without a route from the internet, in at least two zones"
  type        = list(string)
  validation {
    condition     = length(var.private_subnet_ids) >= 2
    error_message = "Use subnets in at least two availability zones."
  }
}

variable "database_security_group_id" { type = string }

resource "aws_db_subnet_group" "orders" {
  name       = "orders-production"
  subnet_ids = var.private_subnet_ids
}

resource "aws_db_instance" "orders" {
  identifier                  = "orders-production"
  engine                      = "postgres"
  engine_version              = "17"
  instance_class              = "db.m7g.large"
  allocated_storage           = 100
  max_allocated_storage       = 500
  storage_encrypted           = true
  multi_az                    = true
  db_subnet_group_name        = aws_db_subnet_group.orders.name
  vpc_security_group_ids      = [var.database_security_group_id]
  username                    = "orders_admin"
  manage_master_user_password = true # created and rotated in Secrets Manager
  backup_retention_period     = 14
  deletion_protection         = true
  final_snapshot_identifier   = "orders-production-final"

  lifecycle {
    prevent_destroy = true
  }
}
